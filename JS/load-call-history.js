async function loadCallHistory(conversationId, currentUserId, otherUserId) {
    try {
        if (!window.supabaseClient) return;
        const { data: calls, error } = await window.supabaseClient
            .from('calls')
            .select('*')
            .or(`and(caller_id.eq.${currentUserId},receiver_id.eq.${otherUserId}),and(caller_id.eq.${otherUserId},receiver_id.eq.${currentUserId})`)
            .order('created_at', { ascending: true });
        if (error) throw error;
        calls.forEach(call => {
            const isSent = call.caller_id === currentUserId;
            const callMessage = formatCallAsMessage(call, isSent);
            const existingMessage = document.querySelector(`[data-call-id="${call.id}"]`);
            if (!existingMessage) {
                appendCallMessage(callMessage, isSent, call.id);
            }
        });
    } catch (error) {
        console.error('Error loading call history:', error);
    }
}
function formatCallAsMessage(call, isSent) {
    let content;
    if (call.status === 'ended' && call.duration > 0) {
        if (call.duration < 60) {
            content = `Call duration: ${call.duration}s`;
        } else {
            const minutes = Math.floor(call.duration / 60);
            const seconds = call.duration % 60;
            content = `Call duration: ${minutes}m ${seconds}s`;
        }
    } else if (call.status === 'rejected') {
        content = isSent ? 'Call declined' : 'Missed call';
    } else if (call.status === 'missed') {
        content = 'Missed call';
    } else {
        content = 'Call';
    }
    return {
        id: call.id,
        content: content,
        created_at: call.created_at,
        message_type: 'call',
        call_type: call.call_type
    };
}
function appendCallMessage(msg, isSent, callId) {
    const messageArea = document.getElementById('messageArea');
    if (!messageArea) return;
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isSent ? 'sent' : 'received'}`;
    messageDiv.setAttribute('data-call-id', callId);
    const time = new Date(msg.created_at).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit'
    });
    const callIcon = msg.call_type === 'video' ? '📹' : '📞';
    const iconColor = isSent ? 'rgba(255, 255, 255, 0.9)' : '#10B981';
    if (isSent) {
        messageDiv.innerHTML = `
            <div class="message-content">
                <div class="message-bubble sent-bubble">
                    <div onclick="startVoiceCall()" style="display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: rgba(255, 255, 255, 0.1); border-radius: 12px; cursor: pointer; transition: all 0.3s ease;" onmouseover="this.style.background='rgba(255, 255, 255, 0.2)'" onmouseout="this.style.background='rgba(255, 255, 255, 0.1)'">
                        <div style="font-size: 24px;">${callIcon}</div>
                        <div style="flex: 1;">
                            <div style="font-size: 14px; font-weight: 500; color: ${iconColor};">${msg.content}</div>
                            <div style="font-size: 11px; opacity: 0.7; margin-top: 2px;">Tap to call back</div>
                        </div>
                    </div>
                </div>
                <div class="message-time">${time}</div>
            </div>
        `;
    } else {
        messageDiv.innerHTML = `
            <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='35' height='35' viewBox='0 0 35 35'%3E%3Ccircle cx='17.5' cy='17.5' r='17.5' fill='%233B82F6'/%3E%3Ctext x='17.5' y='23' font-size='14' fill='white' text-anchor='middle' font-family='Arial'%3EU%3C/text%3E%3C/svg%3E" alt="Avatar" class="message-avatar">
            <div class="message-content">
                <div class="message-bubble received-bubble">
                    <div onclick="startVoiceCall()" style="display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: rgba(0, 0, 0, 0.05); border-radius: 12px; cursor: pointer; transition: all 0.3s ease;" onmouseover="this.style.background='rgba(16, 185, 129, 0.1)'" onmouseout="this.style.background='rgba(0, 0, 0, 0.05)'">
                        <div style="font-size: 24px;">${callIcon}</div>
                        <div style="flex: 1;">
                            <div style="font-size: 14px; font-weight: 500; color: #1E293B;">${msg.content}</div>
                            <div style="font-size: 11px; color: #10B981; margin-top: 2px;">Tap to call back</div>
                        </div>
                    </div>
                </div>
                <div class="message-time">${time}</div>
            </div>
        `;
    }
    messageArea.appendChild(messageDiv);
}
function subscribeToCallUpdates(currentUserId, otherUserId) {
    if (!window.supabaseClient) return;
    window.supabaseClient
        .channel('call-history')
        .on('postgres_changes', {
            event: 'INSERT',
            schema: 'public',
            table: 'calls'
        }, (payload) => {
            const call = payload.new;
            if ((call.caller_id === currentUserId && call.receiver_id === otherUserId) ||
                (call.caller_id === otherUserId && call.receiver_id === currentUserId)) {
                const isSent = call.caller_id === currentUserId;
                const callMessage = formatCallAsMessage(call, isSent);
                appendCallMessage(callMessage, isSent, call.id);
            }
        })
        .on('postgres_changes', {
            event: 'UPDATE',
            schema: 'public',
            table: 'calls'
        }, (payload) => {
            const call = payload.new;
            const existingMessage = document.querySelector(`[data-call-id="${call.id}"]`);
            if (existingMessage && call.status === 'ended') {
                const isSent = call.caller_id === currentUserId;
                const callMessage = formatCallAsMessage(call, isSent);
                const contentDiv = existingMessage.querySelector('.message-bubble > div > div:last-child');
                if (contentDiv) {
                    contentDiv.textContent = callMessage.content;
                }
            }
        })
        .subscribe();
}
window.callHistory = {
    loadCallHistory,
    subscribeToCallUpdates
};