let globalCallSubscription = null;
let currentIncomingCall = null;
async function initGlobalCallListener() {
    console.log('🔔 Initializing global call listener...');
    if (!window.supabaseClient) {
        console.log('⏳ Waiting for Supabase client...');
        setTimeout(initGlobalCallListener, 100);
        return;
    }
    console.log('✅ Supabase client ready');
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (!session) {
        console.log('❌ No session found');
        return;
    }
    const currentUserId = session.user.id;
    console.log('👤 Current user ID:', currentUserId);
    globalCallSubscription = window.supabaseClient
        .channel('global-incoming-calls')
        .on('postgres_changes', {
            event: 'INSERT',
            schema: 'public',
            table: 'calls',
            filter: `receiver_id=eq.${currentUserId}`
        }, async (payload) => {
            console.log('📞 INCOMING CALL DETECTED!', payload);
            const call = payload.new;
            if (call.status === 'ringing') {
                console.log('🔔 Call is ringing, fetching caller info...');
                const { data: caller, error } = await window.supabaseClient
                    .from('profiles')
                    .select('*')
                    .eq('id', call.caller_id)
                    .single();
                if (error) {
                    console.error('❌ Error fetching caller:', error);
                    return;
                }
                if (caller) {
                    console.log('✅ Caller info:', caller);
                    currentIncomingCall = call;
                    showGlobalIncomingCall(caller, call);
                } else {
                    console.log('❌ No caller found');
                }
            } else {
                console.log('ℹ️ Call status is not ringing:', call.status);
            }
        })
        .subscribe((status) => {
            console.log('📡 Subscription status:', status);
        });
    console.log('✅ Global call listener initialized for user:', currentUserId);
}
function showGlobalIncomingCall(caller, call) {
    console.log('🎨 Showing incoming call overlay for:', caller.full_name || caller.username);
    const existing = document.getElementById('globalIncomingCallOverlay');
    if (existing) {
        console.log('🗑️ Removing existing overlay');
        existing.remove();
    }
    const initials = caller.full_name
        ? caller.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
        : 'U';
    const avatarUrl = caller.profile_picture_url ||
        `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140' viewBox='0 0 140 140'%3E%3Ccircle cx='70' cy='70' r='70' fill='%233B82F6'/%3E%3Ctext x='70' y='92' font-size='56' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
    const overlay = document.createElement('div');
    overlay.id = 'globalIncomingCallOverlay';
    overlay.innerHTML = `
        <style>
            #globalIncomingCallOverlay {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                z-index: 999999;
                display: flex;
                align-items: center;
                justify-content: center;
                animation: fadeIn 0.3s ease;
            }
            .global-call-bg {
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: linear-gradient(135deg, rgba(16, 185, 129, 0.95), rgba(5, 150, 105, 0.95));
                backdrop-filter: blur(10px);
            }
            .global-call-content {
                position: relative;
                z-index: 1000000;
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 32px;
                padding: 40px;
            }
            .global-call-pulse {
                position: relative;
                width: 180px;
                height: 180px;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .global-pulse-ring {
                position: absolute;
                width: 100%;
                height: 100%;
                border: 4px solid rgba(255, 255, 255, 0.6);
                border-radius: 50%;
                animation: pulseRing 2s cubic-bezier(0.215, 0.61, 0.355, 1) infinite;
            }
            .global-pulse-ring:nth-child(2) {
                animation-delay: 0.5s;
            }
            .global-pulse-ring:nth-child(3) {
                animation-delay: 1s;
            }
            @keyframes pulseRing {
                0% {
                    transform: scale(0.8);
                    opacity: 1;
                }
                100% {
                    transform: scale(1.4);
                    opacity: 0;
                }
            }
            .global-call-avatar {
                width: 140px;
                height: 140px;
                border-radius: 50%;
                overflow: hidden;
                border: 5px solid white;
                box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
                position: relative;
                z-index: 10;
                animation: avatarBounce 2s ease-in-out infinite;
            }
            @keyframes avatarBounce {
                0%, 100% {
                    transform: scale(1);
                }
                50% {
                    transform: scale(1.05);
                }
            }
            .global-call-avatar img {
                width: 100%;
                height: 100%;
                object-fit: cover;
            }
            .global-call-name {
                font-size: 36px;
                font-weight: 700;
                color: white;
                text-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
                margin: 0;
                text-align: center;
            }
            .global-call-subtitle {
                font-size: 20px;
                color: rgba(255, 255, 255, 0.9);
                font-weight: 500;
                margin: 0;
                text-align: center;
            }
            .global-call-buttons {
                display: flex;
                gap: 40px;
                margin-top: 40px;
            }
            .global-call-btn {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 12px;
                background: none;
                border: none;
                cursor: pointer;
                transition: all 0.3s ease;
            }
            .global-call-btn:hover {
                transform: scale(1.1);
            }
            .global-btn-icon {
                width: 72px;
                height: 72px;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 32px;
                box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
                transition: all 0.3s ease;
            }
            .global-decline-btn .global-btn-icon {
                background: #EF4444;
                transform: rotate(135deg);
            }
            .global-answer-btn .global-btn-icon {
                background: white;
                animation: answerPulse 1.5s ease-in-out infinite;
            }
            @keyframes answerPulse {
                0%, 100% {
                    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
                }
                50% {
                    box-shadow: 0 4px 32px rgba(255, 255, 255, 0.6);
                }
            }
            .global-btn-label {
                font-size: 16px;
                font-weight: 600;
                color: white;
                text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
            }
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
        </style>
        <div class="global-call-bg"></div>
        <div class="global-call-content">
            <div class="global-call-pulse">
                <div class="global-pulse-ring"></div>
                <div class="global-pulse-ring"></div>
                <div class="global-pulse-ring"></div>
                <div class="global-call-avatar">
                    <img src="${avatarUrl}" alt="Caller">
                </div>
            </div>
            <h2 class="global-call-name">${caller.full_name || caller.username || 'Unknown'}</h2>
            <p class="global-call-subtitle">Incoming voice call...</p>
            <div class="global-call-buttons">
                <button class="global-call-btn global-decline-btn" onclick="declineGlobalCall()">
                    <div class="global-btn-icon">📞</div>
                    <div class="global-btn-label">Decline</div>
                </button>
                <button class="global-call-btn global-answer-btn" onclick="answerGlobalCall('${call.id}', '${caller.id}')">
                    <div class="global-btn-icon">📞</div>
                    <div class="global-btn-label">Answer</div>
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
    playRingtone();
}
window.answerGlobalCall = function(callId, callerId) {
    stopRingtone();
    sessionStorage.setItem('incomingCallId', callId);
    sessionStorage.setItem('incomingCallerId', callerId);
    window.location.href = `chat.html?friend=${callerId}&answer_call=true`;
};
window.declineGlobalCall = async function() {
    stopRingtone();
    if (currentIncomingCall && window.supabaseClient) {
        await window.supabaseClient
            .from('calls')
            .update({ 
                status: 'rejected',
                ended_at: new Date().toISOString()
            })
            .eq('id', currentIncomingCall.id);
    }
    const overlay = document.getElementById('globalIncomingCallOverlay');
    if (overlay) overlay.remove();
    currentIncomingCall = null;
};
let ringtoneAudio = null;
function playRingtone() {
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        gainNode.gain.value = 0.3;
        oscillator.start();
        let beepCount = 0;
        const beepInterval = setInterval(() => {
            if (beepCount % 2 === 0) {
                gainNode.gain.value = 0.3;
            } else {
                gainNode.gain.value = 0;
            }
            beepCount++;
            if (beepCount > 60) {
                clearInterval(beepInterval);
                oscillator.stop();
            }
        }, 500);
        window.currentRingtone = { oscillator, interval: beepInterval };
    } catch (error) {
        console.log('Could not play ringtone:', error);
    }
}
function stopRingtone() {
    if (window.currentRingtone) {
        try {
            window.currentRingtone.oscillator.stop();
            clearInterval(window.currentRingtone.interval);
        } catch (e) {}
        window.currentRingtone = null;
    }
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGlobalCallListener);
} else {
    initGlobalCallListener();
}