class VoiceCall {
    constructor(supabase, currentUser, otherUser) {
        this.supabase = supabase;
        this.currentUser = currentUser;
        this.otherUser = otherUser;
        this.peerConnection = null;
        this.localStream = null;
        this.callId = null;
        this.signalSubscription = null;
        this.callSubscription = null;
        this.isInitiator = false;
        this.pendingIceCandidates = []; 
        this.remoteDescriptionSet = false;
        this.iceServers = {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' }
            ]
        };
    }
    async startCall() {
        try {
            this.isInitiator = true;
            this.localStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                },
                video: false
            });
            const { data: call, error } = await this.supabase
                .from('calls')
                .insert([{
                    caller_id: this.currentUser.id,
                    receiver_id: this.otherUser.id,
                    status: 'ringing',
                    call_type: 'voice',
                    started_at: null 
                }])
                .select()
                .single();
            if (error) throw error;
            this.callId = call.id;
            await this.setupPeerConnection();
            this.subscribeToSignals();
            this.subscribeToCallStatus();
            const offer = await this.peerConnection.createOffer();
            await this.peerConnection.setLocalDescription(offer);
            await this.sendSignal('offer', {
                sdp: offer.sdp,
                type: offer.type
            });
            return this.callId;
        } catch (error) {
            console.error('Error starting call:', error);
            this.cleanup();
            throw error;
        }
    }
    async answerCall(callId) {
        try {
            this.isInitiator = false;
            this.callId = callId;
            this.localStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                },
                video: false
            });
            await this.supabase
                .from('calls')
                .update({
                    status: 'accepted',
                    started_at: new Date().toISOString()
                })
                .eq('id', callId);
            await this.setupPeerConnection();
            this.subscribeToSignals();
            this.subscribeToCallStatus();
            const { data: signals } = await this.supabase
                .from('call_signals')
                .select('*')
                .eq('call_id', callId)
                .eq('signal_type', 'offer')
                .order('created_at', { ascending: false })
                .limit(1);
            if (signals && signals.length > 0) {
                const offer = signals[0].signal_data;
                await this.peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
                const answer = await this.peerConnection.createAnswer();
                await this.peerConnection.setLocalDescription(answer);
                await this.sendSignal('answer', {
                    sdp: answer.sdp,
                    type: answer.type
                });
            }
        } catch (error) {
            console.error('Error answering call:', error);
            this.cleanup();
            throw error;
        }
    }
    async setupPeerConnection() {
        this.peerConnection = new RTCPeerConnection(this.iceServers);
        this.localStream.getTracks().forEach(track => {
            console.log('🎤 Adding local track:', track.kind, 'enabled:', track.enabled, 'muted:', track.muted);
            this.peerConnection.addTrack(track, this.localStream);
        });
        this.peerConnection.onicecandidate = async (event) => {
            if (event.candidate) {
                console.log('🧊 ICE candidate:', event.candidate.candidate);
                await this.sendSignal('ice-candidate', {
                    candidate: event.candidate.candidate,
                    sdpMLineIndex: event.candidate.sdpMLineIndex,
                    sdpMid: event.candidate.sdpMid
                });
            } else {
                console.log('🧊 ICE gathering complete');
            }
        };
        this.peerConnection.oniceconnectionstatechange = () => {
            console.log('🧊 ICE connection state:', this.peerConnection.iceConnectionState);
        };
        this.peerConnection.ontrack = (event) => {
            console.log('📻 Remote track received:', event.track.kind, 'enabled:', event.track.enabled, 'muted:', event.track.muted);
            console.log('📻 Remote stream:', event.streams[0]);
            const remoteAudio = document.getElementById('remoteAudio');
            if (remoteAudio) {
                console.log('✅ Remote audio element found');
                remoteAudio.srcObject = event.streams[0];
                remoteAudio.volume = 1.0;
                remoteAudio.autoplay = true;
                remoteAudio.playsinline = true;
                event.track.onmute = () => console.log('🔇 Remote track muted');
                event.track.onunmute = () => console.log('🔊 Remote track unmuted');
                event.track.onended = () => console.log('⏹️ Remote track ended');
                const playPromise = remoteAudio.play();
                if (playPromise !== undefined) {
                    playPromise
                        .then(() => {
                            console.log('✅ Remote audio playing successfully');
                        })
                        .catch(error => {
                            console.error('❌ Error playing remote audio:', error);
                            console.log('💡 Waiting for user interaction to play audio...');
                            if (window.showNotification) {
                                window.showNotification('Click anywhere to enable audio', 'info');
                            }
                            const playOnInteraction = () => {
                                remoteAudio.play()
                                    .then(() => {
                                        console.log('✅ Remote audio playing after user interaction');
                                        document.removeEventListener('click', playOnInteraction);
                                        document.removeEventListener('touchstart', playOnInteraction);
                                    })
                                    .catch(e => console.error('❌ Still cannot play:', e));
                            };
                            document.addEventListener('click', playOnInteraction, { once: true });
                            document.addEventListener('touchstart', playOnInteraction, { once: true });
                        });
                }
            } else {
                console.error('❌ Remote audio element not found!');
                console.log('💡 Creating remote audio element dynamically...');
                const audio = document.createElement('audio');
                audio.id = 'remoteAudio';
                audio.autoplay = true;
                audio.playsinline = true;
                audio.srcObject = event.streams[0];
                audio.volume = 1.0;
                document.body.appendChild(audio);
                audio.play()
                    .then(() => console.log('✅ Dynamic remote audio playing'))
                    .catch(e => console.error('❌ Dynamic audio error:', e));
            }
        };
        this.peerConnection.onconnectionstatechange = () => {
            console.log('🔌 Connection state:', this.peerConnection.connectionState);
            if (this.peerConnection.connectionState === 'connected') {
                console.log('✅ WebRTC connection established!');
                if (window.onCallConnected) {
                    window.onCallConnected();
                }
            } else if (this.peerConnection.connectionState === 'disconnected') {
                console.log('⚠️ WebRTC connection disconnected');
            } else if (this.peerConnection.connectionState === 'failed') {
                console.error('❌ WebRTC connection failed');
                console.error('💡 Possible causes:');
                console.error('   - Both users on same device (not supported)');
                console.error('   - Firewall blocking WebRTC');
                console.error('   - Network issues');
                console.error('   - Need TURN servers for NAT traversal');
                if (window.showNotification) {
                    window.showNotification('Call connection failed. Please check your network.', 'error');
                }
                setTimeout(() => {
                    this.endCall();
                }, 1000);
            }
        };
        this.peerConnection.onsignalingstatechange = () => {
            console.log('📡 Signaling state:', this.peerConnection.signalingState);
        };
    }
    async sendSignal(type, data) {
        try {
            await this.supabase
                .from('call_signals')
                .insert([{
                    call_id: this.callId,
                    sender_id: this.currentUser.id,
                    signal_type: type,
                    signal_data: data
                }]);
        } catch (error) {
            console.error('Error sending signal:', error);
        }
    }
    subscribeToSignals() {
        this.signalSubscription = this.supabase
            .channel(`call-signals-${this.callId}`)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'call_signals',
                filter: `call_id=eq.${this.callId}`
            }, async (payload) => {
                const signal = payload.new;
                if (signal.sender_id === this.currentUser.id) return;
                try {
                    if (signal.signal_type === 'offer') {
                        await this.peerConnection.setRemoteDescription(
                            new RTCSessionDescription(signal.signal_data)
                        );
                        this.remoteDescriptionSet = true;
                        await this.processPendingIceCandidates();
                    } else if (signal.signal_type === 'answer') {
                        await this.peerConnection.setRemoteDescription(
                            new RTCSessionDescription(signal.signal_data)
                        );
                        this.remoteDescriptionSet = true;
                        await this.processPendingIceCandidates();
                    } else if (signal.signal_type === 'ice-candidate') {
                        if (!this.remoteDescriptionSet) {
                            console.log('Queuing ICE candidate until remote description is set');
                            this.pendingIceCandidates.push(signal.signal_data);
                        } else {
                            await this.peerConnection.addIceCandidate(
                                new RTCIceCandidate(signal.signal_data)
                            );
                        }
                    }
                } catch (error) {
                    console.error('Error handling signal:', error);
                }
            })
            .subscribe();
    }
    async processPendingIceCandidates() {
        console.log(`Processing ${this.pendingIceCandidates.length} pending ICE candidates`);
        for (const candidate of this.pendingIceCandidates) {
            try {
                await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (error) {
                console.error('Error adding pending ICE candidate:', error);
            }
        }
        this.pendingIceCandidates = [];
    }
    subscribeToCallStatus() {
        this.callSubscription = this.supabase
            .channel(`call-status-${this.callId}`)
            .on('postgres_changes', {
                event: 'UPDATE',
                schema: 'public',
                table: 'calls',
                filter: `id=eq.${this.callId}`
            }, (payload) => {
                const call = payload.new;
                if (call.status === 'rejected') {
                    if (window.onCallRejected) {
                        window.onCallRejected();
                    }
                    this.cleanup();
                } else if (call.status === 'ended') {
                    if (window.onCallEnded) {
                        window.onCallEnded();
                    }
                    this.cleanup();
                } else if (call.status === 'accepted' && this.isInitiator) {
                    if (window.onCallAccepted) {
                        window.onCallAccepted();
                    }
                }
            })
            .subscribe();
    }
    async rejectCall() {
        try {
            await this.supabase
                .from('calls')
                .update({
                    status: 'rejected',
                    ended_at: new Date().toISOString()
                })
                .eq('id', this.callId);
            await this.sendCallMessage(0);
            this.cleanup();
        } catch (error) {
            console.error('Error rejecting call:', error);
        }
    }
    async endCall() {
        try {
            if (this.callId) {
                const startTime = await this.getCallStartTime();
                const duration = startTime ? Math.floor((Date.now() - new Date(startTime).getTime()) / 1000) : 0;
                await this.supabase
                    .from('calls')
                    .update({
                        status: 'ended',
                        ended_at: new Date().toISOString(),
                        duration: duration
                    })
                    .eq('id', this.callId);
                await this.sendCallMessage(duration);
            }
            this.cleanup();
        } catch (error) {
            console.error('Error ending call:', error);
            this.cleanup();
        }
    }
    async sendCallMessage(duration) {
        try {
            const { data: participants } = await this.supabase
                .from('conversation_participants')
                .select('conversation_id')
                .in('user_id', [this.currentUser.id, this.otherUser.id]);
            if (!participants || participants.length === 0) return;
            const conversationCounts = {};
            participants.forEach(p => {
                conversationCounts[p.conversation_id] = (conversationCounts[p.conversation_id] || 0) + 1;
            });
            const conversationId = Object.keys(conversationCounts).find(id => conversationCounts[id] === 2);
            if (!conversationId) return;
            let durationText;
            if (duration === 0) {
                durationText = 'Missed call';
            } else if (duration < 60) {
                durationText = `Call duration: ${duration}s`;
            } else {
                const minutes = Math.floor(duration / 60);
                const seconds = duration % 60;
                durationText = `Call duration: ${minutes}m ${seconds}s`;
            }
            await this.supabase
                .from('messages')
                .insert([{
                    conversation_id: conversationId,
                    sender_id: this.currentUser.id,
                    content: `📞 ${durationText}`,
                    message_type: 'call'
                }]);
        } catch (error) {
            console.error('Error sending call message:', error);
        }
    }
    async getCallStartTime() {
        try {
            const { data } = await this.supabase
                .from('calls')
                .select('started_at')
                .eq('id', this.callId)
                .single();
            return data?.started_at;
        } catch (error) {
            return null;
        }
    }
    toggleMute() {
        if (this.localStream) {
            const audioTrack = this.localStream.getAudioTracks()[0];
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled;
                return !audioTrack.enabled; 
            }
        }
        return false;
    }
    cleanup() {
        if (this.localStream) {
            this.localStream.getTracks().forEach(track => track.stop());
            this.localStream = null;
        }
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }
        if (this.signalSubscription) {
            this.supabase.removeChannel(this.signalSubscription);
            this.signalSubscription = null;
        }
        if (this.callSubscription) {
            this.supabase.removeChannel(this.callSubscription);
            this.callSubscription = null;
        }
        this.remoteDescriptionSet = false;
        this.pendingIceCandidates = [];
    }
}
window.showNotification = window.showNotification || function (message, type = 'info') {
    console.log(`[${type.toUpperCase()}] ${message}`);
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 16px 24px;
        background: ${type === 'error' ? '#EF4444' : type === 'success' ? '#10B981' : '#3B82F6'};
        color: white;
        border-radius: 12px;
        font-weight: 600;
        z-index: 10000;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
        animation: slideIn 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
};
window.VoiceCall = VoiceCall;