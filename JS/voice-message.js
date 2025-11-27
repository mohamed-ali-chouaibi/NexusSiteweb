class VoiceMessageRecorder {
    constructor() {
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.isRecording = false;
        this.startTime = null;
        this.timerInterval = null;
    }
    async startRecording() {
        try {
            console.log('🎤 Requesting microphone access...');
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                throw new Error('Your browser does not support audio recording');
            }
            const stream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });
            console.log('✅ Microphone access granted');
            console.log('🎙️ Audio tracks:', stream.getAudioTracks().length);
            if (!window.MediaRecorder) {
                throw new Error('Your browser does not support MediaRecorder');
            }
            let mimeType = 'audio/webm';
            if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
                mimeType = 'audio/webm;codecs=opus';
            } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
                mimeType = 'audio/ogg;codecs=opus';
            } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
                mimeType = 'audio/mp4';
            }
            console.log('🎵 Using MIME type:', mimeType);
            this.mediaRecorder = new MediaRecorder(stream, { mimeType });
            this.audioChunks = [];
            this.startTime = Date.now();
            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    console.log('📦 Audio chunk received:', event.data.size, 'bytes');
                    this.audioChunks.push(event.data);
                }
            };
            this.mediaRecorder.onstop = () => {
                console.log('⏹️ Recording stopped, total chunks:', this.audioChunks.length);
                const audioBlob = new Blob(this.audioChunks, { type: mimeType });
                console.log('🎵 Audio blob created:', audioBlob.size, 'bytes');
                this.onRecordingComplete(audioBlob);
                stream.getTracks().forEach(track => {
                    console.log('🛑 Stopping track:', track.label);
                    track.stop();
                });
            };
            this.mediaRecorder.onerror = (event) => {
                console.error('❌ MediaRecorder error:', event.error);
            };
            this.mediaRecorder.start(100); 
            this.isRecording = true;
            console.log('🔴 Recording started');
            return true;
        } catch (error) {
            console.error('❌ Error starting recording:', error);
            let errorMessage = 'Failed to start recording';
            if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
                errorMessage = 'Microphone access denied. Please allow microphone access in your browser settings.';
            } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
                errorMessage = 'No microphone found. Please connect a microphone and try again.';
            } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
                errorMessage = 'Microphone is already in use by another application.';
            } else if (error.message) {
                errorMessage = error.message;
            }
            alert(errorMessage);
            return false;
        }
    }
    stopRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.isRecording = false;
            return true;
        }
        return false;
    }
    cancelRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.isRecording = false;
            this.audioChunks = [];
        }
    }
    getDuration() {
        if (this.startTime) {
            return Math.floor((Date.now() - this.startTime) / 1000);
        }
        return 0;
    }
    onRecordingComplete(audioBlob) {
    }
}
window.VoiceMessageRecorder = VoiceMessageRecorder;