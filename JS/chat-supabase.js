let supabase;
let currentUser = null;
let currentConversation = null;
let otherUser = null;
let messagesSubscription = null;
function getTranslation(key) {
    if (typeof t === 'function') {
        return t(key);
    }
    return null;
}
function waitForSupabase() {
    return new Promise((resolve) => {
        function check() {
            if (window.supabaseClient) {
                supabase = window.supabaseClient;
                resolve();
            } else {
                setTimeout(check, 50);
            }
        }
        check();
    });
}
function navigateWithAnimation(url) {
    document.body.classList.add('page-exit');
    setTimeout(() => window.location.href = url, 400);
}
function getStatusIcon(status) {
    switch (status) {
        case 'sent':
            return `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" style="display: inline-block; vertical-align: middle;">
                <path d="M13.5 4L6 11.5L2.5 8" stroke="#94A3B8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`;
        case 'delivered':
            return `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" style="display: inline-block; vertical-align: middle;">
                <path d="M13.5 4L6 11.5L2.5 8" stroke="#94A3B8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M15 4L7.5 11.5" stroke="#94A3B8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`;
        case 'read':
            return `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" style="display: inline-block; vertical-align: middle;">
                <path d="M13.5 4L6 11.5L2.5 8" stroke="#3B82F6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M15 4L7.5 11.5" stroke="#3B82F6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`;
        default:
            return '';
    }
}
async function checkAuth() {
    try {
        if (!supabase) {
            console.error('Supabase client not initialized in checkAuth');
            await waitForSupabase();
        }
        const { data: { session }, error } = await supabase.auth.getSession();
        console.log('Session check:', { session, error });
        if (error) {
            console.error('Session error:', error);
            window.location.href = 'auth.html';
            return null;
        }
        if (!session) {
            console.error('No session found - redirecting to auth');
            window.location.href = 'auth.html';
            return null;
        }
        console.log('Authenticated user:', session.user.id);
        return session.user;
    } catch (error) {
        console.error('Auth check error:', error);
        window.location.href = 'auth.html';
        return null;
    }
}
async function getOrCreateConversation(userId, friendId) {
    try {
        if (!supabase) {
            console.error('Supabase client not initialized in getOrCreateConversation');
            await waitForSupabase();
        }
        const { data: myConversations, error: myConvError } = await supabase
            .from('conversation_participants')
            .select('conversation_id')
            .eq('user_id', userId);
        if (myConvError) throw myConvError;
        if (myConversations && myConversations.length > 0) {
            for (const conv of myConversations) {
                const { data: participants, error: partError } = await supabase
                    .from('conversation_participants')
                    .select('user_id')
                    .eq('conversation_id', conv.conversation_id);
                if (partError) continue;
                const userIds = participants.map(p => p.user_id);
                if (userIds.length === 2 && userIds.includes(userId) && userIds.includes(friendId)) {
                    console.log('Found existing conversation:', conv.conversation_id);
                    return conv.conversation_id;
                }
            }
        }
        console.log('Creating new conversation...');
        console.log('userId:', userId, 'friendId:', friendId);
        console.log('currentUser:', currentUser);
        const { data: newConv, error: createError } = await supabase
            .from('conversations')
            .insert([{
                is_group: false,
                created_by: userId
            }])
            .select()
            .single();
        if (createError) {
            console.error('Error creating conversation:', createError);
            throw createError;
        }
        console.log('New conversation created:', newConv.id);
        console.log('Adding participants:', { conversationId: newConv.id, userId, friendId });
        const { data: participantsData, error: participantsError } = await supabase
            .from('conversation_participants')
            .insert([
                { conversation_id: newConv.id, user_id: userId },
                { conversation_id: newConv.id, user_id: friendId }
            ])
            .select();
        if (participantsError) {
            console.error('Error adding participants:', participantsError);
            throw participantsError;
        }
        console.log('Participants added:', participantsData);
        console.log('Participants added successfully');
        return newConv.id;
    } catch (error) {
        console.error('Error getting/creating conversation:', error);
        return null;
    }
}
async function loadMessages() {
    const messageArea = document.getElementById('messageArea');
    try {
        if (!supabase) {
            console.error('Supabase client not initialized in loadMessages');
            await waitForSupabase();
        }
        const { data, error } = await supabase
            .from('messages')
            .select('*, sender:profiles!messages_sender_id_fkey(*)')
            .eq('conversation_id', currentConversation)
            .order('created_at', { ascending: true });
        if (error) throw error;
        messageArea.innerHTML = '';
        if (!data || data.length === 0) {
            messageArea.innerHTML = `
                <div class="date-divider">Today</div>
                <div style="text-align: center; padding: 40px; color: #64748B;">
                    No messages yet. Start the conversation! <svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 12l2 2 4-4"/><path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9c2.12 0 4.07.74 5.61 1.98"/></svg>
                </div>
            `;
            return;
        }
        messageArea.innerHTML = '<div class="date-divider">Today</div>';
        if (window.messageEncryption) {
            for (let msg of data) {
                if (msg.is_encrypted && msg.message_type === 'text') {
                    try {
                        msg.content = await window.messageEncryption.decryptMessage(msg.content, currentConversation);
                        console.log('🔓 Message decrypted');
                    } catch (decError) {
                        console.error('Decryption failed:', decError);
                        msg.content = '🔒 [Encrypted message]';
                    }
                }
            }
        }
        const messageIds = data.map(m => m.id);
        const allReactions = await loadAllReactions(messageIds);
        const messagesWithReplies = data.filter(msg => msg.reply_to_message_id);
        if (messagesWithReplies.length > 0) {
            const replyIds = messagesWithReplies.map(msg => msg.reply_to_message_id);
            const { data: replyData } = await supabase
                .from('messages')
                .select('id, content, sender_id, message_type')
                .in('id', replyIds);
            if (replyData) {
                messagesWithReplies.forEach(msg => {
                    const replyInfo = replyData.find(reply => reply.id === msg.reply_to_message_id);
                    if (replyInfo) {
                        msg.reply_to = [replyInfo];
                    }
                });
            }
        }
        data.forEach(msg => {
            const isSent = msg.sender_id === currentUser.id;
            appendMessage(msg, isSent);
            displayReactionsForMessage(msg.id, allReactions[msg.id] || []);
        });
        await markMessagesAsRead();
        messageArea.scrollTop = messageArea.scrollHeight;
    } catch (error) {
        console.error('Error loading messages:', error);
        messageArea.innerHTML = '<div style="text-align: center; padding: 40px; color: #EF4444;">Error loading messages</div>';
    }
}
function getFileIcon(filename) {
    if (!filename) return '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10,9 9,9 8,9"/></svg>';
    const ext = filename.split('.').pop().toLowerCase();
    const icons = {
        'pdf': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
        'doc': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2563EB" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
        'docx': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2563EB" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
        'xls': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
        'xlsx': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
        'ppt': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#EA580C" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
        'pptx': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#EA580C" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
        'txt': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10,9 9,9 8,9"/></svg>',
        'zip': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" stroke-width="2"><path d="M16 22h2a2 2 0 0 0 2-2V7.5L14.5 2H6a2 2 0 0 0-2 2v3"/><polyline points="14,2 14,8 20,8"/><circle cx="10" cy="20" r="2"/><path d="M10 7v6l4 1v-6"/></svg>',
        'rar': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" stroke-width="2"><path d="M16 22h2a2 2 0 0 0 2-2V7.5L14.5 2H6a2 2 0 0 0-2 2v3"/><polyline points="14,2 14,8 20,8"/><circle cx="10" cy="20" r="2"/><path d="M10 7v6l4 1v-6"/></svg>',
        'mp3': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
        'wav': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
        'mp4': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#EC4899" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>',
        'avi': '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#EC4899" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>'
    };
    return icons[ext] || '<svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10,9 9,9 8,9"/></svg>';
}
function appendMessage(msg, isSent) {
    const messageArea = document.getElementById('messageArea');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isSent ? 'sent' : 'received'}`;
    messageDiv.setAttribute('data-message-id', msg.id);
    const time = new Date(msg.created_at).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit'
    });
    if (isSent) {
        let bubbleContent = '';
        if (msg.message_type === 'story_notification') {
            bubbleContent = `
                <div onclick="viewHeaderStory()" style="display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: rgba(255, 255, 255, 0.1); border-radius: 12px; cursor: pointer; transition: all 0.3s ease;" onmouseover="this.style.background='rgba(255, 255, 255, 0.2)'" onmouseout="this.style.background='rgba(255, 255, 255, 0.1)'">
                    <svg class="message-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20l-4-4H6.5a2.5 2.5 0 0 1 0-5"/></svg>
                    <div style="flex: 1;">
                        <div style="font-size: 14px; font-weight: 500;">${msg.content.replace(/^<svg[^>]*>.*?<\/svg>\s*/, '')}</div>
                        <div style="font-size: 11px; opacity: 0.7; margin-top: 2px;">Tap to view story</div>
                    </div>
                </div>
            `;
        } else if (msg.message_type === 'story_reaction') {
            bubbleContent = `
                <div style="display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: rgba(239, 68, 68, 0.15); border-radius: 12px;">
                    <svg class="message-icon heart-icon" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                    <div style="font-size: 14px; font-weight: 500;">${msg.content.replace(/^<svg[^>]*>.*?<\/svg>\s*/, '')}</div>
                </div>
            `;
        } else if (msg.message_type === 'story_reply') {
            bubbleContent = `
                <div style="display: flex; flex-direction: column; gap: 8px; padding: 12px; background: rgba(139, 92, 246, 0.15); border-left: 3px solid rgba(139, 92, 246, 0.5); border-radius: 12px;">
                    <div style="font-size: 12px; opacity: 0.8; font-weight: 600;">Reply to story</div>
                    <div style="font-size: 14px; font-weight: 500;">${msg.content.replace(/^<svg[^>]*>.*?<\/svg>\s*Replied to story:\s*/, '').replace(/"/g, '')}</div>
                </div>
            `;
        } else if (msg.message_type === 'call') {
            bubbleContent = `
                <div onclick="startVoiceCall()" style="display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: rgba(255, 255, 255, 0.1); border-radius: 12px; cursor: pointer; transition: all 0.3s ease;" onmouseover="this.style.background='rgba(255, 255, 255, 0.2)'" onmouseout="this.style.background='rgba(255, 255, 255, 0.1)'">
                    <svg class="message-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                    <div style="flex: 1;">
                        <div style="font-size: 14px; font-weight: 500;">${msg.content.replace(/^<svg[^>]*>.*?<\/svg>\s*/, '')}</div>
                        <div style="font-size: 11px; opacity: 0.7; margin-top: 2px;">Tap to call back</div>
                    </div>
                </div>
            `;
        } else if (msg.message_type === 'voice' && msg.media_url) {
            const duration = msg.content.match(/\((\d+)s\)/)?.[1] || '0';
            bubbleContent = `
                <div style="min-width: 240px; display: flex; align-items: center; gap: 10px; padding: 6px 4px;">
                    <button onclick="playVoiceMessage('${msg.id}', '${msg.media_url}')" id="voiceBtn-${msg.id}" style="
                        width: 34px;
                        height: 34px;
                        border-radius: 50%;
                        background: rgba(255, 255, 255, 0.25);
                        border: none;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        transition: all 0.2s ease;
                        flex-shrink: 0;
                    " onmouseover="this.style.background='rgba(255, 255, 255, 0.35)'" onmouseout="this.style.background='rgba(255, 255, 255, 0.25)'">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
                            <path d="M8 5v14l11-7z"/>
                        </svg>
                    </button>
                    <div style="flex: 1; display: flex; align-items: center; gap: 8px;">
                        <div style="flex: 1; height: 24px; background: rgba(255, 255, 255, 0.15); border-radius: 12px; position: relative; overflow: hidden;">
                            <div id="voiceProgress-${msg.id}" style="height: 100%; width: 0%; background: rgba(255, 255, 255, 0.35); transition: width 0.1s linear;"></div>
                            <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; display: flex; align-items: center; padding: 0 8px; gap: 1.5px;">
                                ${Array.from({ length: 25 }, (_, i) => {
                const height = Math.random() * 10 + 6;
                return `<div style="width: 2px; height: ${height}px; background: rgba(255, 255, 255, 0.6); border-radius: 1px;"></div>`;
            }).join('')}
                            </div>
                        </div>
                        <div style="font-size: 11px; color: rgba(255, 255, 255, 0.85); font-weight: 600; min-width: 32px;">
                            <span id="voiceTime-${msg.id}">0:${duration.padStart(2, '0')}</span>
                        </div>
                    </div>
                </div>
            `;
        } else if (msg.media_url && msg.message_type === 'file') {
            const fileIcon = getFileIcon(msg.content);
            const fileSize = 'Document'; 
            bubbleContent = `
                <div style="min-width: 280px;">
                    <div style="display: flex; align-items: center; gap: 12px; padding: 12px; background: rgba(255, 255, 255, 0.15); border-radius: 8px; margin-bottom: 8px;">
                        <div style="width: 48px; height: 48px; background: rgba(255, 255, 255, 0.2); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 24px;">
                            ${fileIcon}
                        </div>
                        <div style="flex: 1; min-width: 0;">
                            <div style="font-weight: 500; font-size: 14px; color: white; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 2px;">${msg.content}</div>
                            <div style="font-size: 12px; color: rgba(255, 255, 255, 0.7);">${fileSize}</div>
                        </div>
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                        <a href="${msg.media_url}" target="_blank" style="
                            padding: 10px;
                            background: rgba(255, 255, 255, 0.15);
                            border-radius: 8px;
                            text-align: center;
                            text-decoration: none;
                            color: white;
                            font-size: 13px;
                            font-weight: 500;
                        ">Open</a>
                        <a href="${msg.media_url}" download="${msg.content}" style="
                            padding: 10px;
                            background: rgba(255, 255, 255, 0.15);
                            border-radius: 8px;
                            text-align: center;
                            text-decoration: none;
                            color: white;
                            font-size: 13px;
                            font-weight: 500;
                        ">Save as...</a>
                    </div>
                </div>
            `;
        } else if (msg.media_url && (msg.message_type === 'image' || msg.media_url.match(/\.(jpg|jpeg|png|gif|webp)$/i))) {
            bubbleContent = `<img src="${msg.media_url}" alt="Uploaded image" style="max-width: 250px; max-height: 300px; border-radius: 12px; display: block; cursor: pointer; object-fit: cover;" onclick="openImageViewer('${msg.media_url}')" onerror="this.style.display='none'; this.parentElement.innerHTML='📷 Image failed to load';">`;
        } else if (msg.content) {
            bubbleContent = msg.content.replace(/\n/g, '<br>');
        }
        const statusIcon = getStatusIcon(msg.status || 'sent');
        messageDiv.setAttribute('data-message-id', msg.id);
        let replyPreview = '';
        if (msg.reply_to && msg.reply_to.length > 0) {
            const replyMsg = msg.reply_to[0];
            let replyContent = replyMsg.content || 'Media message';
            if (replyContent.length > 50) {
                replyContent = replyContent.substring(0, 50) + '...';
            }
            replyPreview = `
                <div style="
                    background: rgba(255, 255, 255, 0.15);
                    border-left: 3px solid rgba(255, 255, 255, 0.5);
                    border-radius: 6px;
                    padding: 8px 12px;
                    margin-bottom: 8px;
                    font-size: 12px;
                ">
                    <div style="color: rgba(255, 255, 255, 0.8); font-weight: 600; margin-bottom: 2px;">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display: inline-block; vertical-align: middle; margin-right: 4px;">
                            <path d="M9 17l-5-5 5-5"/>
                            <path d="M20 18v-2a4 4 0 0 0-4-4H4"/>
                        </svg>
                        Replying to message
                    </div>
                    <div style="color: rgba(255, 255, 255, 0.7); font-style: italic;">${replyContent}</div>
                </div>
            `;
        }
        messageDiv.innerHTML = `
            <div class="message-content">
                <div class="message-bubble sent-bubble" onclick="showReactionPicker(event, '${msg.id}')">
                    ${msg.is_pinned ? '<div class="pin-indicator"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 9h6l-1 7h-4l-1-7z"/><path d="M12 2v7"/><path d="M8 4l8 0"/></svg></div>' : ''}
                    ${replyPreview}
                    <div style="display: inline-block; width: 100%;">
                        ${bubbleContent}
                    </div>
                    <div style="float: right; margin-top: 4px; display: flex; align-items: center; gap: 4px; font-size: 11px; color: rgba(255, 255, 255, 0.7);">
                        <span>${time}</span>
                        <span class="message-status-icon">${statusIcon}</span>
                    </div>
                    <div style="clear: both;"></div>
                    <div class="message-reactions" id="reactions-${msg.id}"></div>
                </div>
            </div>
        `;
    } else {
        const initials = otherUser.full_name
            ? otherUser.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
            : 'U';
        const avatarUrl = otherUser.profile_picture_url ||
            `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='35' height='35' viewBox='0 0 35 35'%3E%3Ccircle cx='17.5' cy='17.5' r='17.5' fill='%233B82F6'/%3E%3Ctext x='17.5' y='23' font-size='14' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
        let bubbleContent = '';
        if (msg.message_type === 'story_notification') {
            bubbleContent = `
                <div onclick="viewHeaderStory()" style="display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: rgba(0, 0, 0, 0.05); border-radius: 12px; cursor: pointer; transition: all 0.3s ease;" onmouseover="this.style.background='rgba(16, 185, 129, 0.1)'" onmouseout="this.style.background='rgba(0, 0, 0, 0.05)'">
                    <svg class="message-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20l-4-4H6.5a2.5 2.5 0 0 1 0-5"/></svg>
                    <div style="flex: 1;">
                        <div style="font-size: 14px; font-weight: 500; color: #1E293B;">${msg.content.replace(/^<svg[^>]*>.*?<\/svg>\s*/, '')}</div>
                        <div style="font-size: 11px; color: #10B981; margin-top: 2px;">Tap to view story</div>
                    </div>
                </div>
            `;
        } else if (msg.message_type === 'story_reaction') {
            bubbleContent = `
                <div style="display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: rgba(239, 68, 68, 0.1); border-radius: 12px;">
                    <svg class="message-icon heart-icon" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                    <div style="font-size: 14px; font-weight: 500; color: #1E293B;">${msg.content.replace(/^<svg[^>]*>.*?<\/svg>\s*/, '')}</div>
                </div>
            `;
        } else if (msg.message_type === 'story_reply') {
            bubbleContent = `
                <div style="display: flex; flex-direction: column; gap: 8px; padding: 12px; background: rgba(139, 92, 246, 0.1); border-left: 3px solid rgba(139, 92, 246, 0.5); border-radius: 12px;">
                    <div style="font-size: 12px; color: #8B5CF6; font-weight: 600;">Reply to story</div>
                    <div style="font-size: 14px; font-weight: 500; color: #1E293B;">${msg.content.replace(/^<svg[^>]*>.*?<\/svg>\s*Replied to story:\s*/, '').replace(/"/g, '')}</div>
                </div>
            `;
        } else if (msg.message_type === 'voice' && msg.media_url) {
            const duration = msg.content.match(/\((\d+)s\)/)?.[1] || '0';
            bubbleContent = `
                <div style="min-width: 240px; display: flex; align-items: center; gap: 10px; padding: 6px 4px;">
                    <button onclick="playVoiceMessage('${msg.id}', '${msg.media_url}')" id="voiceBtn-${msg.id}" style="
                        width: 34px;
                        height: 34px;
                        border-radius: 50%;
                        background: rgba(16, 185, 129, 0.15);
                        border: none;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        transition: all 0.2s ease;
                        flex-shrink: 0;
                    " onmouseover="this.style.background='rgba(16, 185, 129, 0.25)'" onmouseout="this.style.background='rgba(16, 185, 129, 0.15)'">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="#10B981">
                            <path d="M8 5v14l11-7z"/>
                        </svg>
                    </button>
                    <div style="flex: 1; display: flex; align-items: center; gap: 8px;">
                        <div style="flex: 1; height: 24px; background: rgba(16, 185, 129, 0.1); border-radius: 12px; position: relative; overflow: hidden;">
                            <div id="voiceProgress-${msg.id}" style="height: 100%; width: 0%; background: rgba(16, 185, 129, 0.3); transition: width 0.1s linear;"></div>
                            <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; display: flex; align-items: center; padding: 0 8px; gap: 1.5px;">
                                ${Array.from({ length: 25 }, (_, i) => {
                const height = Math.random() * 10 + 6;
                return `<div style="width: 2px; height: ${height}px; background: rgba(16, 185, 129, 0.6); border-radius: 1px;"></div>`;
            }).join('')}
                            </div>
                        </div>
                        <div style="font-size: 11px; color: #64748B; font-weight: 600; min-width: 32px;">
                            <span id="voiceTime-${msg.id}">0:${duration.padStart(2, '0')}</span>
                        </div>
                    </div>
                </div>
            `;
        } else if (msg.message_type === 'call') {
            bubbleContent = `
                <div onclick="startVoiceCall()" style="display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: rgba(0, 0, 0, 0.05); border-radius: 12px; cursor: pointer; transition: all 0.3s ease;" onmouseover="this.style.background='rgba(16, 185, 129, 0.1)'" onmouseout="this.style.background='rgba(0, 0, 0, 0.05)'">
                    <svg class="message-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                    <div style="flex: 1;">
                        <div style="font-size: 14px; font-weight: 500; color: #1E293B;">${msg.content.replace(/^<svg[^>]*>.*?<\/svg>\s*/, '')}</div>
                        <div style="font-size: 11px; color: #10B981; margin-top: 2px;">Tap to call back</div>
                    </div>
                </div>
            `;
        } else if (msg.media_url && msg.message_type === 'file') {
            const fileIcon = getFileIcon(msg.content);
            const fileSize = 'Document';
            bubbleContent = `
                <div style="min-width: 280px;">
                    <div style="display: flex; align-items: center; gap: 12px; padding: 12px; background: rgba(0, 0, 0, 0.05); border-radius: 8px; margin-bottom: 8px;">
                        <div style="width: 48px; height: 48px; background: rgba(0, 0, 0, 0.08); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 24px;">
                            ${fileIcon}
                        </div>
                        <div style="flex: 1; min-width: 0;">
                            <div style="font-weight: 500; font-size: 14px; color: #1E293B; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 2px;">${msg.content}</div>
                            <div style="font-size: 12px; color: #64748B;">${fileSize}</div>
                        </div>
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                        <a href="${msg.media_url}" target="_blank" style="
                            padding: 10px;
                            background: rgba(0, 0, 0, 0.05);
                            border-radius: 8px;
                            text-align: center;
                            text-decoration: none;
                            color: #1E293B;
                            font-size: 13px;
                            font-weight: 500;
                        ">Open</a>
                        <a href="${msg.media_url}" download="${msg.content}" style="
                            padding: 10px;
                            background: rgba(0, 0, 0, 0.05);
                            border-radius: 8px;
                            text-align: center;
                            text-decoration: none;
                            color: #1E293B;
                            font-size: 13px;
                            font-weight: 500;
                        ">Save as...</a>
                    </div>
                </div>
            `;
        } else if (msg.media_url && (msg.message_type === 'image' || msg.media_url.match(/\.(jpg|jpeg|png|gif|webp)$/i))) {
            bubbleContent = `<img src="${msg.media_url}" alt="Uploaded image" style="max-width: 250px; max-height: 300px; border-radius: 12px; display: block; cursor: pointer; object-fit: cover;" onclick="openImageViewer('${msg.media_url}')" onerror="this.style.display='none'; this.parentElement.innerHTML='📷 Image failed to load';">`;
        } else if (msg.content) {
            bubbleContent = msg.content.replace(/\n/g, '<br>');
        }
        let receivedReplyPreview = '';
        if (msg.reply_to && msg.reply_to.length > 0) {
            const replyMsg = msg.reply_to[0];
            let replyContent = replyMsg.content || 'Media message';
            if (replyContent.length > 50) {
                replyContent = replyContent.substring(0, 50) + '...';
            }
            receivedReplyPreview = `
                <div style="
                    background: rgba(148, 163, 184, 0.1);
                    border-left: 3px solid #10B981;
                    border-radius: 6px;
                    padding: 8px 12px;
                    margin-bottom: 8px;
                    font-size: 12px;
                ">
                    <div style="color: #10B981; font-weight: 600; margin-bottom: 2px;">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display: inline-block; vertical-align: middle; margin-right: 4px;">
                            <path d="M9 17l-5-5 5-5"/>
                            <path d="M20 18v-2a4 4 0 0 0-4-4H4"/>
                        </svg>
                        Replying to message
                    </div>
                    <div style="color: #64748B; font-style: italic;">${replyContent}</div>
                </div>
            `;
        }
        messageDiv.innerHTML = `
            <img src="${avatarUrl}" alt="Avatar" class="message-avatar">
            <div class="message-content">
                <div class="message-bubble received-bubble" onclick="showReactionPicker(event, '${msg.id}')">
                    ${msg.is_pinned ? '<div class="pin-indicator"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 9h6l-1 7h-4l-1-7z"/><path d="M12 2v7"/><path d="M8 4l8 0"/></svg></div>' : ''}
                    ${receivedReplyPreview}
                    <div style="display: inline-block; width: 100%;">
                        ${bubbleContent}
                    </div>
                    <div style="float: right; margin-top: 4px; font-size: 11px; color: #64748B;">
                        <span>${time}</span>
                    </div>
                    <div style="clear: both;"></div>
                    <div class="message-reactions" id="reactions-${msg.id}"></div>
                </div>
            </div>
        `;
    }
    const typingIndicator = document.getElementById('typingIndicator');
    if (typingIndicator && typingIndicator.parentNode === messageArea) {
        messageArea.removeChild(typingIndicator);
    }
    messageArea.appendChild(messageDiv);
    const messageBubble = messageDiv.querySelector('.message-bubble');
    if (messageBubble) {
        messageBubble.addEventListener('contextmenu', (event) => {
            if (window.showMessageContextMenu) {
                window.showMessageContextMenu(event, msg.id, messageDiv);
            }
        });
    }
    if (typingIndicator) {
        messageArea.appendChild(typingIndicator);
    }
    messageArea.scrollTop = messageArea.scrollHeight;
}
async function sendMessage(content, mediaUrl = null, messageType = 'text', replyToMessageId = null) {
    try {
        if (!supabase) {
            console.error('Supabase client not initialized in sendMessage');
            await waitForSupabase();
        }
        const originalContent = content;
        let finalContent = content;
        let isEncrypted = false;
        if (messageType === 'text' && content && window.messageEncryption) {
            try {
                finalContent = await window.messageEncryption.encryptMessage(content, currentConversation);
                isEncrypted = true;
                console.log('✅ Message encrypted for storage');
            } catch (encError) {
                console.error('Encryption failed, sending unencrypted:', encError);
            }
        }
        const messageData = {
            conversation_id: currentConversation,
            sender_id: currentUser.id,
            content: finalContent,
            media_url: mediaUrl,
            message_type: messageType,
            is_encrypted: isEncrypted,
            status: 'sent'
        };
        if (replyToMessageId) {
            messageData.reply_to_message_id = replyToMessageId;
        }
        const { data, error } = await supabase
            .from('messages')
            .insert([messageData])
            .select('*, sender:profiles!messages_sender_id_fkey(*)')
            .single();
        if (error) throw error;
        if (isEncrypted) {
            data.content = originalContent;
        }
        if (replyToMessageId) {
            const { data: replyData } = await supabase
                .from('messages')
                .select('id, content, sender_id, message_type')
                .eq('id', replyToMessageId)
                .single();
            if (replyData) {
                data.reply_to = [replyData];
            }
        }
        return data;
    } catch (error) {
        console.error('Error sending message:', error);
        return null;
    }
}
function subscribeToMessages() {
    if (!supabase) {
        console.error('Supabase client not initialized in subscribeToMessages');
        return;
    }
    messagesSubscription = supabase
        .channel('messages')
        .on('postgres_changes', {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `conversation_id=eq.${currentConversation}`
        }, async (payload) => {
            const { data: sender } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', payload.new.sender_id)
                .single();
            const message = { ...payload.new, sender };
            const isSent = message.sender_id === currentUser.id;
            if (message.is_encrypted && message.message_type === 'text' && window.messageEncryption) {
                try {
                    message.content = await window.messageEncryption.decryptMessage(message.content, currentConversation);
                    console.log('🔓 Real-time message decrypted');
                } catch (decError) {
                    console.error('Real-time decryption failed:', decError);
                    message.content = '🔒 [Encrypted message]';
                }
            }
            if (!isSent) {
                appendMessage(message, false);
                await supabase
                    .from('messages')
                    .update({ status: 'delivered' })
                    .eq('id', message.id);
            } else {
                updateMessageStatus(message.id, message.status);
            }
        })
        .on('postgres_changes', {
            event: 'UPDATE',
            schema: 'public',
            table: 'messages',
            filter: `conversation_id=eq.${currentConversation}`
        }, (payload) => {
            console.log('📨 Message UPDATE received:', payload.new);
            if (payload.new.sender_id === currentUser.id) {
                console.log('🔄 Updating status for our message');
                updateMessageStatus(payload.new.id, payload.new.status);
            }
        })
        .subscribe();
}
function updateMessageStatus(messageId, status) {
    const statusIcon = getStatusIcon(status);
    const messageElement = document.querySelector(`[data-message-id="${messageId}"] .message-status-icon`);
    if (messageElement) {
        messageElement.innerHTML = statusIcon;
        console.log(`✅ Status updated for message ${messageId}: ${status}`);
    }
}
async function markMessagesAsRead() {
    try {
        await supabase
            .from('messages')
            .update({ status: 'read' })
            .eq('conversation_id', currentConversation)
            .neq('sender_id', currentUser.id)
            .in('status', ['sent', 'delivered']);
        console.log('✓ Messages marked as read');
    } catch (error) {
        console.error('Error marking messages as read:', error);
    }
}
async function initChat() {
    console.log('=== INIT CHAT START ===');
    await waitForSupabase();
    console.log('Supabase client ready:', !!supabase);
    const user = await checkAuth();
    if (!user) {
        console.log('No user - exiting initChat');
        return;
    }
    console.log('User authenticated:', user.id);
    currentUser = user;
    const urlParams = new URLSearchParams(window.location.search);
    const friendId = urlParams.get('friend');
    const groupId = urlParams.get('group');
    if (!friendId && !groupId) {
        const headerName = document.querySelector('.header-name');
        if (headerName) headerName.textContent = 'Select a conversation';
        const headerStatus = document.querySelector('.header-status');
        if (headerStatus) headerStatus.textContent = 'No conversation selected';
        document.getElementById('messageArea').innerHTML = `
            <div style="text-align: center; padding: 60px 20px; color: #64748B;">
                <div style="font-size: 48px; margin-bottom: 16px;">💬</div>
                <h3 style="font-size: 20px; margin-bottom: 8px;">Select a conversation</h3>
                <p style="margin-bottom: 24px;">Go to your dashboard to start chatting</p>
                <button onclick="navigateWithAnimation('dashboard.html')" style="padding: 12px 24px; background: linear-gradient(135deg, #10B981, #059669); color: white; border: none; border-radius: 12px; font-weight: 600; cursor: pointer;">Go to Dashboard</button>
            </div>
        `;
        return;
    }
    if (groupId) {
        await initGroupChat(groupId);
    } else {
        await initDirectChat(friendId);
    }
}
async function initDirectChat(friendId) {
    const { data: friend, error: friendError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', friendId)
        .single();
    if (friendError || !friend) {
        document.getElementById('messageArea').innerHTML = `
            <div style="text-align: center; padding: 60px 20px; color: #EF4444;">
                <div style="font-size: 48px; margin-bottom: 16px;">❌</div>
                <h3 style="font-size: 20px; margin-bottom: 8px;">User not found</h3>
                <p style="margin-bottom: 24px;">This user doesn't exist or has been deleted</p>
                <button onclick="navigateWithAnimation('dashboard.html')" style="padding: 12px 24px; background: linear-gradient(135deg, #10B981, #059669); color: white; border: none; border-radius: 12px; font-weight: 600; cursor: pointer;">Go to Dashboard</button>
            </div>
        `;
        return;
    }
    otherUser = friend;
    updateHeader(friend);
    currentConversation = await getOrCreateConversation(currentUser.id, friendId);
    if (currentConversation) {
        await loadMessages();
        subscribeToMessages();
        if (window.callHistory) {
            await window.callHistory.loadCallHistory(currentConversation, currentUser.id, friendId);
            window.callHistory.subscribeToCallUpdates(currentUser.id, friendId);
        }
    } else {
        document.getElementById('messageArea').innerHTML = `
            <div style="text-align: center; padding: 40px; color: #EF4444;">
                Error creating conversation
            </div>
        `;
    }
}
async function initGroupChat(groupId) {
    const { data: conversation, error: convError } = await supabase
        .from('conversations')
        .select('*')
        .eq('id', groupId)
        .eq('is_group', true)
        .single();
    if (convError || !conversation) {
        document.getElementById('messageArea').innerHTML = `
            <div style="text-align: center; padding: 60px 20px; color: #EF4444;">
                <div style="font-size: 48px; margin-bottom: 16px;">❌</div>
                <h3 style="font-size: 20px; margin-bottom: 8px;">Group not found</h3>
                <p style="margin-bottom: 24px;">This group doesn't exist or has been deleted</p>
                <button onclick="navigateWithAnimation('dashboard.html')" style="padding: 12px 24px; background: linear-gradient(135deg, #10B981, #059669); color: white; border: none; border-radius: 12px; font-weight: 600; cursor: pointer;">Go to Dashboard</button>
            </div>
        `;
        return;
    }
    const { data: participant, error: partError } = await supabase
        .from('conversation_participants')
        .select('*')
        .eq('conversation_id', groupId)
        .eq('user_id', currentUser.id)
        .single();
    if (partError || !participant) {
        document.getElementById('messageArea').innerHTML = `
            <div style="text-align: center; padding: 60px 20px; color: #EF4444;">
                <div style="font-size: 48px; margin-bottom: 16px;"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg></div>
                <h3 style="font-size: 20px; margin-bottom: 8px;">Access Denied</h3>
                <p style="margin-bottom: 24px;">You are not a member of this group</p>
                <button onclick="navigateWithAnimation('dashboard.html')" style="padding: 12px 24px; background: linear-gradient(135deg, #10B981, #059669); color: white; border: none; border-radius: 12px; font-weight: 600; cursor: pointer;">Go to Dashboard</button>
            </div>
        `;
        return;
    }
    currentConversation = groupId;
    otherUser = null; 
    updateGroupHeader(conversation);
    await loadMessages();
    subscribeToMessages();
}
function updateGroupHeader(group) {
    console.log('Updating header with group:', group);
    const avatarUrl = group.group_picture_url ||
        `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='45' height='45' viewBox='0 0 45 45'%3E%3Ccircle cx='22.5' cy='22.5' r='22.5' fill='%238B5CF6'/%3E%3Cg transform='translate(22.5,22.5) scale(0.9)'%3E%3Cpath d='M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2' stroke='white' stroke-width='2' fill='none' transform='translate(-12,-12)'/%3E%3Ccircle cx='-3' cy='-5' r='4' stroke='white' stroke-width='2' fill='none'/%3E%3Cpath d='M23 21v-2a4 4 0 0 0-3-3.87' stroke='white' stroke-width='2' fill='none' transform='translate(-12,-12)'/%3E%3Cpath d='M16 3.13a4 4 0 0 1 0 7.75' stroke='white' stroke-width='2' fill='none' transform='translate(-12,-12)'/%3E%3C/g%3E%3C/svg%3E`;
    const contacts = JSON.parse(localStorage.getItem('contacts') || '{}');
    contacts[group.id] = {
        name: group.group_name || 'Unnamed Group',
        avatar: avatarUrl
    };
    localStorage.setItem('contacts', JSON.stringify(contacts));
    const headerAvatar = document.querySelector('.header-avatar');
    if (headerAvatar) {
        headerAvatar.src = avatarUrl;
        console.log('Group avatar updated');
    }
    const headerName = document.querySelector('.header-name');
    if (headerName) {
        headerName.textContent = group.group_name || 'Unnamed Group';
        console.log('Group name updated to:', headerName.textContent);
    }
    const headerStatus = document.querySelector('.header-status');
    if (headerStatus) {
        loadGroupMemberCount(group.id).then(count => {
            headerStatus.textContent = `${count} members`;
        });
    }
    const storyCircle = document.querySelector('.story-circle');
    if (storyCircle) {
        storyCircle.style.display = 'none';
    }
    updateGroupOptionsMenu(group);
}
async function loadGroupMemberCount(groupId) {
    try {
        const { count, error } = await supabase
            .from('conversation_participants')
            .select('*', { count: 'exact', head: true })
            .eq('conversation_id', groupId);
        if (error) throw error;
        return count || 0;
    } catch (error) {
        console.error('Error loading member count:', error);
        return 0;
    }
}
function updateGroupOptionsMenu(group) {
    const moreOptionsMenu = document.getElementById('moreOptionsMenu');
    if (!moreOptionsMenu) return;
    moreOptionsMenu.innerHTML = `
        <button class="menu-item" onclick="viewGroupInfo('${group.id}')">
            <span class="menu-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="16" x2="12" y2="12"/>
                    <line x1="12" y1="8" x2="12.01" y2="8"/>
                </svg>
            </span>
            <span class="menu-label">Group Info</span>
        </button>
        <button class="menu-item" onclick="viewGroupMembers('${group.id}')">
            <span class="menu-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                    <circle cx="9" cy="7" r="4"/>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                </svg>
            </span>
            <span class="menu-label">View Members</span>
        </button>
        <button class="menu-item" onclick="addGroupMembers('${group.id}')">
            <span class="menu-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="12" y1="5" x2="12" y2="19"/>
                    <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
            </span>
            <span class="menu-label">Add Members</span>
        </button>
        <button class="menu-item" onclick="searchInChat()">
            <span class="menu-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="11" cy="11" r="8"/>
                    <path d="m21 21-4.35-4.35"/>
                </svg>
            </span>
            <span class="menu-label">Search</span>
        </button>
        <button class="menu-item" onclick="muteNotifications()">
            <span class="menu-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M6.3 20.3a1 1 0 0 1-1.4-1.4l14.1-14.1a1 1 0 0 1 1.4 1.4l-14.1 14.1z"/>
                    <path d="M19.07 4.93a10 10 0 0 0-15.2 1.85"/>
                    <path d="M20.94 15.06A10 10 0 0 0 9.07 4.93"/>
                    <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
            </span>
            <span class="menu-label">Mute Notifications</span>
        </button>
        <button class="menu-item" onclick="clearChat()">
            <span class="menu-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3,6 5,6 21,6"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                    <line x1="10" y1="11" x2="10" y2="17"/>
                    <line x1="14" y1="11" x2="14" y2="17"/>
                </svg>
            </span>
            <span class="menu-label">Clear Chat</span>
        </button>
        <button class="menu-item danger" onclick="leaveGroup('${group.id}')">
            <span class="menu-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                    <polyline points="16,17 21,12 16,7"/>
                    <line x1="21" y1="12" x2="9" y2="12"/>
                </svg>
            </span>
            <span class="menu-label">Leave Group</span>
        </button>
    `;
}
function updateHeader(friend) {
    console.log('Updating header with friend:', friend);
    const initials = friend.full_name
        ? friend.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
        : friend.username ? friend.username.substring(0, 2).toUpperCase() : 'U';
    const avatarUrl = friend.profile_picture_url ||
        `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='45' height='45' viewBox='0 0 45 45'%3E%3Ccircle cx='22.5' cy='22.5' r='22.5' fill='%233B82F6'/%3E%3Ctext x='22.5' y='29' font-size='18' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
    const contacts = JSON.parse(localStorage.getItem('contacts') || '{}');
    contacts[friend.id] = {
        name: friend.full_name || friend.username || 'User',
        avatar: avatarUrl
    };
    localStorage.setItem('contacts', JSON.stringify(contacts));
    const headerAvatar = document.querySelector('.header-avatar');
    if (headerAvatar) {
        headerAvatar.src = avatarUrl;
        console.log('Avatar updated');
    }
    const headerName = document.querySelector('.header-name');
    if (headerName) {
        headerName.textContent = friend.full_name || friend.username || 'User';
        console.log('Name updated to:', headerName.textContent);
    }
    const headerStatus = document.querySelector('.header-status');
    if (headerStatus) {
        headerStatus.textContent = getTranslation('chat.activeNow') || 'Active now';
    }
    checkFriendStory(friend.id);
}
async function checkFriendStory(friendId) {
    try {
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { data: stories, error } = await supabase
            .from('stories')
            .select('*')
            .eq('user_id', friendId)
            .gte('created_at', twentyFourHoursAgo)
            .order('created_at', { ascending: false });
        if (error) throw error;
        const storyCircle = document.getElementById('headerStoryCircle');
        const headerStatus = document.getElementById('headerStatus');
        if (stories && stories.length > 0) {
            storyCircle.classList.add('has-story');
            storyCircle.setAttribute('data-has-story', 'true');
            storyCircle.setAttribute('data-story-count', stories.length);
            headerStatus.textContent = `Posted a story ${getTimeAgo(stories[0].created_at)}`;
            window.friendStories = stories;
        } else {
            storyCircle.classList.remove('has-story');
            storyCircle.removeAttribute('data-has-story');
        }
    } catch (error) {
        console.error('Error checking friend story:', error);
    }
}
function getTimeAgo(timestamp) {
    try {
        const now = new Date();
        const time = new Date(timestamp);
        const diff = Math.floor((now - time) / 1000);
        if (diff < 60) return 'just now';
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
        return `${Math.floor(diff / 86400)}d ago`;
    } catch (error) {
        return 'recently';
    }
}
async function uploadAndSendImage(file) {
    try {
        if (!supabase || !currentUser || !currentConversation) {
            console.error('Not ready to upload');
            return false;
        }
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `${currentUser.id}/${fileName}`;
        const { data: uploadData, error: uploadError } = await supabase.storage
            .from('message-media')
            .upload(filePath, file, {
                cacheControl: '3600',
                upsert: false
            });
        if (uploadError) {
            console.error('Upload error:', uploadError);
            return false;
        }
        const { data: urlData } = supabase.storage
            .from('message-media')
            .getPublicUrl(filePath);
        console.log('Image uploaded, URL:', urlData.publicUrl);
        const message = await sendMessage('', urlData.publicUrl, 'image');
        if (message) {
            appendMessage(message, true);
            return true;
        }
        return false;
    } catch (error) {
        console.error('Error uploading image:', error);
        return false;
    }
}
async function clearConversation() {
    try {
        if (!supabase || !currentConversation) {
            console.error('Not ready to clear conversation');
            return false;
        }
        const { error } = await supabase
            .from('messages')
            .delete()
            .eq('conversation_id', currentConversation);
        if (error) {
            console.error('Error clearing conversation:', error);
            return false;
        }
        return true;
    } catch (error) {
        console.error('Error clearing conversation:', error);
        return false;
    }
}
async function blockUser() {
    try {
        if (!supabase || !currentUser || !otherUser) {
            console.error('Not ready to block user');
            return false;
        }
        const { error: deleteError } = await supabase
            .from('friendships')
            .delete()
            .or(`and(user_id.eq.${currentUser.id},friend_id.eq.${otherUser.id}),and(user_id.eq.${otherUser.id},friend_id.eq.${currentUser.id})`);
        if (deleteError) {
            console.error('Error deleting friendships:', deleteError);
            return false;
        }
        const { error: insertError } = await supabase
            .from('friendships')
            .insert([{
                user_id: currentUser.id,
                friend_id: otherUser.id,
                status: 'blocked'
            }]);
        if (insertError) {
            console.error('Error creating block:', insertError);
            return false;
        }
        return true;
    } catch (error) {
        console.error('Error blocking user:', error);
        return false;
    }
}
async function getSharedMedia() {
    try {
        if (!supabase || !currentConversation) {
            console.error('Not ready to get shared media');
            return [];
        }
        const { data, error } = await supabase
            .from('messages')
            .select('*')
            .eq('conversation_id', currentConversation)
            .not('media_url', 'is', null)
            .order('created_at', { ascending: false });
        if (error) {
            console.error('Error getting shared media:', error);
            return [];
        }
        return data || [];
    } catch (error) {
        console.error('Error getting shared media:', error);
        return [];
    }
}
async function togglePin(messageId) {
    try {
        if (!supabase) {
            await waitForSupabase();
        }
        const { data: message, error: fetchError } = await supabase
            .from('messages')
            .select('is_pinned')
            .eq('id', messageId)
            .single();
        if (fetchError) throw fetchError;
        const { error } = await supabase
            .from('messages')
            .update({ is_pinned: !message.is_pinned })
            .eq('id', messageId);
        if (error) throw error;
        return true;
    } catch (error) {
        console.error('Error toggling pin:', error);
        return false;
    }
}
async function addReaction(messageId, emoji) {
    try {
        if (!supabase || !currentUser) {
            await waitForSupabase();
        }
        const { data: existing } = await supabase
            .from('message_reactions')
            .select('id')
            .eq('message_id', messageId)
            .eq('user_id', currentUser.id)
            .eq('reaction', emoji)
            .single();
        if (existing) {
            await supabase
                .from('message_reactions')
                .delete()
                .eq('id', existing.id);
        } else {
            await supabase
                .from('message_reactions')
                .insert([{
                    message_id: messageId,
                    user_id: currentUser.id,
                    reaction: emoji
                }]);
        }
        await loadReactionsForMessage(messageId);
        return true;
    } catch (error) {
        console.error('Error adding reaction:', error);
        return false;
    }
}
async function loadAllReactions(messageIds) {
    try {
        if (!supabase || !messageIds || messageIds.length === 0) {
            return {};
        }
        const { data, error } = await supabase
            .from('message_reactions')
            .select('reaction, user_id, message_id, profiles(full_name)')
            .in('message_id', messageIds);
        if (error) throw error;
        const byMessage = {};
        (data || []).forEach(r => {
            if (!byMessage[r.message_id]) {
                byMessage[r.message_id] = [];
            }
            byMessage[r.message_id].push(r);
        });
        return byMessage;
    } catch (error) {
        console.error('Error loading all reactions:', error);
        return {};
    }
}
function displayReactionsForMessage(messageId, reactions) {
    try {
        const grouped = {};
        reactions.forEach(r => {
            if (!grouped[r.reaction]) {
                grouped[r.reaction] = [];
            }
            grouped[r.reaction].push(r);
        });
        const reactionsDiv = document.getElementById(`reactions-${messageId}`);
        if (reactionsDiv) {
            reactionsDiv.innerHTML = '';
            Object.keys(grouped).forEach(emoji => {
                const count = grouped[emoji].length;
                const hasReacted = grouped[emoji].some(r => r.user_id === currentUser.id);
                const reactionBtn = document.createElement('span');
                reactionBtn.className = `reaction-item ${hasReacted ? 'has-reacted' : ''}`;
                reactionBtn.innerHTML = `
                    <span style="font-size: 14px;">${emoji}</span>
                    ${count > 1 ? `<span class="reaction-count">${count}</span>` : ''}
                `;
                reactionBtn.onclick = (e) => {
                    e.stopPropagation();
                    addReaction(messageId, emoji);
                };
                reactionsDiv.appendChild(reactionBtn);
            });
        }
    } catch (error) {
        console.error('Error displaying reactions:', error);
    }
}
async function loadReactionsForMessage(messageId) {
    try {
        if (!supabase) {
            await waitForSupabase();
        }
        const { data, error } = await supabase
            .from('message_reactions')
            .select('reaction, user_id, profiles(full_name)')
            .eq('message_id', messageId);
        if (error) throw error;
        displayReactionsForMessage(messageId, data || []);
        return true;
    } catch (error) {
        console.error('Error loading reactions:', error);
        return false;
    }
}
async function reloadMessages() {
    await loadMessages();
}
async function getPinnedMessages() {
    try {
        if (!supabase || !currentConversation) {
            console.error('Not ready to get pinned messages');
            return [];
        }
        const { data, error } = await supabase
            .from('messages')
            .select('*')
            .eq('conversation_id', currentConversation)
            .eq('is_pinned', true)
            .order('created_at', { ascending: false });
        if (error) {
            console.error('Error getting pinned messages:', error);
            return [];
        }
        if (data && window.messageEncryption) {
            for (let msg of data) {
                if (msg.is_encrypted && msg.message_type === 'text') {
                    try {
                        msg.content = await window.messageEncryption.decryptMessage(msg.content, currentConversation);
                        console.log('🔓 Pinned message decrypted');
                    } catch (decError) {
                        console.error('Pinned message decryption failed:', decError);
                        msg.content = '🔒 [Encrypted message - unable to decrypt]';
                    }
                }
            }
        }
        return data || [];
    } catch (error) {
        console.error('Error getting pinned messages:', error);
        return [];
    }
}
async function uploadAndSendDocument(file) {
    try {
        if (!supabase || !currentUser || !currentConversation) {
            console.error('Not ready to upload');
            return false;
        }
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}_${file.name}`;
        const filePath = `${currentUser.id}/${fileName}`;
        const { data: uploadData, error: uploadError } = await supabase.storage
            .from('message-media')
            .upload(filePath, file, {
                cacheControl: '3600',
                upsert: false
            });
        if (uploadError) {
            console.error('Upload error:', uploadError);
            return false;
        }
        const { data: urlData } = supabase.storage
            .from('message-media')
            .getPublicUrl(filePath);
        const message = await sendMessage(file.name, urlData.publicUrl, 'file');
        if (message) {
            appendMessage(message, true);
            return true;
        }
        return false;
    } catch (error) {
        console.error('Error uploading document:', error);
        return false;
    }
}
window.viewGroupInfo = function (groupId) {
    alert(getTranslation('chat.groupInfoComingSoon') || 'Group info feature coming soon!');
};
window.viewGroupMembers = function (groupId) {
    alert(getTranslation('chat.viewMembersComingSoon') || 'View members feature coming soon!');
};
window.addGroupMembers = function (groupId) {
    alert(getTranslation('chat.addMembersComingSoon') || 'Add members feature coming soon!');
};
window.leaveGroup = async function (groupId) {
    if (!confirm('Are you sure you want to leave this group?')) return;
    try {
        const { error } = await supabase
            .from('conversation_participants')
            .delete()
            .eq('conversation_id', groupId)
            .eq('user_id', currentUser.id);
        if (error) throw error;
        await supabase
            .from('messages')
            .insert([{
                conversation_id: groupId,
                sender_id: currentUser.id,
                content: `<svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 12l2 2 4-4"/><path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9c2.12 0 4.07.74 5.61 1.98"/></svg> ${currentUser.user_metadata?.full_name || 'User'} left the group`,
                message_type: 'system'
            }]);
        alert(getTranslation('chat.youHaveLeftGroup') || 'You have left the group');
        window.location.href = 'dashboard.html';
    } catch (error) {
        console.error('Error leaving group:', error);
        alert(getTranslation('chat.failedToLeaveGroup') || 'Failed to leave group');
    }
};
async function uploadAndSendVoice(audioBlob, duration) {
    try {
        console.log('🎤 Uploading voice message to Supabase Storage...');
        if (!supabase) {
            console.error('Supabase client not initialized');
            return false;
        }
        const timestamp = Date.now();
        const fileName = `voice_${currentUser.id}_${timestamp}.webm`;
        const filePath = `${currentUser.id}/${fileName}`;
        const { data: uploadData, error: uploadError } = await supabase.storage
            .from('chat-media')
            .upload(filePath, audioBlob, {
                cacheControl: '3600',
                upsert: false,
                contentType: 'audio/webm'
            });
        if (uploadError) {
            console.error('❌ Upload error:', uploadError);
            throw uploadError;
        }
        console.log('✅ Voice message uploaded:', uploadData.path);
        const { data: urlData } = supabase.storage
            .from('chat-media')
            .getPublicUrl(filePath);
        console.log('📎 Voice message URL:', urlData.publicUrl);
        const message = await sendMessage(
            `Voice message (${duration}s)`,
            urlData.publicUrl,
            'voice'
        );
        if (message) {
            appendMessage(message, true);
            console.log('✅ Voice message sent successfully');
            return true;
        }
        return false;
    } catch (error) {
        console.error('❌ Error uploading voice message:', error);
        return false;
    }
}
window.chatSupabase = {
    initChat,
    sendMessage,
    uploadAndSendImage,
    uploadAndSendDocument,
    uploadAndSendVoice,
    clearConversation,
    blockUser,
    getSharedMedia,
    getPinnedMessages,
    togglePin,
    addReaction,
    reloadMessages,
    appendMessageToUI: appendMessage,
    currentUser: () => currentUser,
    currentConversation: () => currentConversation,
    getOtherUser: () => otherUser
};