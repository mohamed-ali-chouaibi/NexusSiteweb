class NotificationSystem {
    constructor() {
        this.notifications = [];
        this.maxNotifications = 5;
        this.init();
    }
    async init() {
        this.createNotificationContainer();
        await this.getCurrentUserId();
        this.setupMessageListener();
        this.requestNotificationPermission();
    }
    createNotificationContainer() {
        let container = document.getElementById('notificationContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'notificationContainer';
            container.className = 'notification-container';
            document.body.appendChild(container);
            console.log('Notification container created');
        } else {
            console.log('Notification container already exists');
        }
    }
    async requestNotificationPermission() {
        if ('Notification' in window && Notification.permission === 'default') {
            await Notification.requestPermission();
        }
    }
    async getCurrentUserId() {
        if (typeof supabaseClient !== 'undefined' && supabaseClient) {
            const { data: { session } } = await supabaseClient.auth.getSession();
            if (session && session.user) {
                localStorage.setItem('currentUserId', session.user.id);
                return session.user.id;
            }
        }
        return localStorage.getItem('currentUserId');
    }
    setupMessageListener() {
        const waitForSupabase = () => {
            if (typeof supabaseClient !== 'undefined' && supabaseClient) {
                console.log('Setting up message listener...');
                const channel = supabaseClient
                    .channel('new-messages-notifications')
                    .on('postgres_changes', {
                        event: 'INSERT',
                        schema: 'public',
                        table: 'messages'
                    }, (payload) => {
                        console.log('New message received:', payload.new);
                        this.handleNewMessage(payload.new);
                    })
                    .subscribe((status) => {
                        console.log('Notification subscription status:', status);
                        if (status === 'SUBSCRIBED') {
                            console.log('🔔 Notification system is ready! You will receive notifications for new messages.');
                        }
                    });
            } else {
                console.log('Waiting for supabase client...');
                setTimeout(waitForSupabase, 100);
            }
        };
        waitForSupabase();
    }
    async handleNewMessage(message) {
        console.log('Handling new message:', message);
        const currentUserId = await this.getCurrentUserId();
        console.log('Current user ID:', currentUserId, 'Message sender:', message.sender_id);
        if (message.sender_id === currentUserId) {
            console.log('Skipping notification - own message');
            return;
        }
        if (message.is_encrypted && message.message_type === 'text' && message.content) {
            try {
                let attempts = 0;
                while (typeof window.messageEncryption === 'undefined' && attempts < 10) {
                    await new Promise(resolve => setTimeout(resolve, 100));
                    attempts++;
                }
                if (typeof window.messageEncryption !== 'undefined' && window.messageEncryption) {
                    message.content = await window.messageEncryption.decryptMessage(message.content, message.conversation_id);
                    console.log('🔓 Notification message decrypted');
                } else {
                    console.warn('Message encryption module not available after waiting');
                    message.content = '🔒 Encrypted message';
                }
            } catch (decError) {
                console.error('Notification decryption failed:', decError);
                message.content = '🔒 Encrypted message';
            }
        }
        console.log('Showing notification for message from:', message.sender_id);
        this.showNotification(message);
        this.showBrowserNotification(message);
    }
    async showNotification(message) {
        const notification = await this.createNotificationElement(message);
        const container = document.getElementById('notificationContainer');
        if (this.notifications.length >= this.maxNotifications) {
            const oldest = this.notifications.shift();
            oldest.element.remove();
        }
        container.appendChild(notification);
        this.notifications.push({
            id: message.id,
            element: notification,
            timestamp: Date.now()
        });
        setTimeout(() => {
            notification.classList.add('show');
        }, 100);
        setTimeout(() => {
            this.removeNotification(notification);
        }, 5000);
    }
    async createNotificationElement(message) {
        const notification = document.createElement('div');
        notification.className = 'notification-item';
        let senderInfo;
        try {
            senderInfo = await this.getSenderInfo(message.sender_id);
        } catch (error) {
            console.error('Error getting sender info:', error);
            senderInfo = {
                name: this.getSenderName(message.sender_id),
                avatar: this.getSenderAvatar(message.sender_id)
            };
        }
        let groupInfo = null;
        let displayName = senderInfo.name;
        if (message.conversation_id && typeof supabaseClient !== 'undefined' && supabaseClient) {
            try {
                const { data: conversation, error } = await supabaseClient
                    .from('conversations')
                    .select('is_group, group_name')
                    .eq('id', message.conversation_id)
                    .single();
                if (!error && conversation && conversation.is_group) {
                    groupInfo = conversation;
                    displayName = `${senderInfo.name} in ${conversation.group_name || 'Group'}`;
                }
            } catch (error) {
                console.error('Error checking conversation type:', error);
            }
        }
        let content = message.content;
        if (message.message_type === 'image') {
            content = '📷 Photo';
        } else if (message.message_type === 'voice') {
            content = '🎤 Voice message';
        } else if (message.message_type === 'call') {
            content = '📞 Missed call';
        } else if (content && content.length > 50) {
            content = content.substring(0, 50) + '...';
        }
        notification.innerHTML = `
            <div class="notification-avatar">
                <img src="${senderInfo.avatar}" alt="${senderInfo.name}">
                ${groupInfo ? '<div class="group-indicator">👥</div>' : ''}
            </div>
            <div class="notification-content">
                <div class="notification-sender">${displayName}</div>
                <div class="notification-message">${content}</div>
                <div class="notification-time">${this.formatTime(new Date())}</div>
            </div>
            <button class="notification-close" onclick="notificationSystem.removeNotification(this.parentElement)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
            </button>
        `;
        notification.addEventListener('click', (e) => {
            if (!e.target.closest('.notification-close')) {
                this.openChat(message.sender_id, message);
                this.removeNotification(notification);
            }
        });
        return notification;
    }
    async getSenderInfo(senderId) {
        const contacts = JSON.parse(localStorage.getItem('contacts') || '{}');
        if (contacts[senderId]) {
            return contacts[senderId];
        }
        if (typeof supabaseClient !== 'undefined' && supabaseClient) {
            try {
                const { data: profile, error } = await supabaseClient
                    .from('profiles')
                    .select('id, full_name, username, profile_picture_url')
                    .eq('id', senderId)
                    .single();
                if (!error && profile) {
                    const initials = profile.full_name
                        ? profile.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
                        : profile.username ? profile.username.substring(0, 2).toUpperCase() : '?';
                    const senderInfo = {
                        name: profile.full_name || profile.username || 'Unknown Contact',
                        avatar: profile.profile_picture_url ||
                            `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='20' fill='%233B82F6'/%3E%3Ctext x='20' y='26' font-size='16' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`
                    };
                    contacts[senderId] = senderInfo;
                    localStorage.setItem('contacts', JSON.stringify(contacts));
                    return senderInfo;
                }
            } catch (error) {
                console.error('Error fetching sender info:', error);
            }
        }
        return {
            name: 'Unknown Contact',
            avatar: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='20' fill='%233B82F6'/%3E%3Ctext x='20' y='26' font-size='16' fill='white' text-anchor='middle' font-family='Arial'%3E?%3C/text%3E%3C/svg%3E"
        };
    }
    getSenderName(senderId) {
        const contacts = JSON.parse(localStorage.getItem('contacts') || '{}');
        return contacts[senderId]?.name || 'Unknown Contact';
    }
    getSenderAvatar(senderId) {
        const contacts = JSON.parse(localStorage.getItem('contacts') || '{}');
        return contacts[senderId]?.avatar || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='20' fill='%233B82F6'/%3E%3Ctext x='20' y='26' font-size='16' fill='white' text-anchor='middle' font-family='Arial'%3E?%3C/text%3E%3C/svg%3E";
    }
    async showBrowserNotification(message) {
        if ('Notification' in window && Notification.permission === 'granted') {
            let senderInfo;
            try {
                senderInfo = await this.getSenderInfo(message.sender_id);
            } catch (error) {
                senderInfo = {
                    name: this.getSenderName(message.sender_id),
                    avatar: this.getSenderAvatar(message.sender_id)
                };
            }
            let content = message.content;
            if (message.is_encrypted && message.message_type === 'text' && message.content) {
                try {
                    let attempts = 0;
                    while (typeof window.messageEncryption === 'undefined' && attempts < 10) {
                        await new Promise(resolve => setTimeout(resolve, 100));
                        attempts++;
                    }
                    if (typeof window.messageEncryption !== 'undefined' && window.messageEncryption) {
                        content = await window.messageEncryption.decryptMessage(message.content, message.conversation_id);
                        console.log('🔓 Browser notification message decrypted');
                    } else {
                        content = 'Encrypted message';
                    }
                } catch (decError) {
                    console.error('Browser notification decryption failed:', decError);
                    content = 'Encrypted message';
                }
            } else if (message.message_type === 'image') {
                content = 'Sent a photo';
            } else if (message.message_type === 'voice') {
                content = 'Sent a voice message';
            } else if (message.message_type === 'call') {
                content = 'Missed call';
            }
            let notificationTitle = `New message from ${senderInfo.name}`;
            if (message.conversation_id && typeof supabaseClient !== 'undefined' && supabaseClient) {
                try {
                    const { data: conversation, error } = await supabaseClient
                        .from('conversations')
                        .select('is_group, group_name')
                        .eq('id', message.conversation_id)
                        .single();
                    if (!error && conversation && conversation.is_group) {
                        notificationTitle = `${senderInfo.name} in ${conversation.group_name || 'Group'}`;
                    }
                } catch (error) {
                    console.error('Error checking conversation for browser notification:', error);
                }
            }
            const notification = new Notification(notificationTitle, {
                body: content,
                icon: senderInfo.avatar,
                tag: `message-${message.id}`,
                requireInteraction: false
            });
            notification.onclick = () => {
                window.focus();
                this.openChat(message.sender_id, message);
                notification.close();
            };
            setTimeout(() => {
                notification.close();
            }, 5000);
        }
    }
    removeNotification(notificationElement) {
        notificationElement.classList.add('hide');
        setTimeout(() => {
            const index = this.notifications.findIndex(n => n.element === notificationElement);
            if (index > -1) {
                this.notifications.splice(index, 1);
            }
            notificationElement.remove();
        }, 300);
    }
    async openChat(senderId, message = null) {
        try {
            if (message && message.conversation_id) {
                if (typeof supabaseClient !== 'undefined' && supabaseClient) {
                    const { data: conversation, error } = await supabaseClient
                        .from('conversations')
                        .select('is_group')
                        .eq('id', message.conversation_id)
                        .single();
                    if (!error && conversation) {
                        if (conversation.is_group) {
                            window.location.href = `chat.html?group=${message.conversation_id}`;
                            return;
                        }
                    }
                }
            }
            window.location.href = `chat.html?friend=${senderId}`;
        } catch (error) {
            console.error('Error opening chat:', error);
            window.location.href = `chat.html?friend=${senderId}`;
        }
    }
    formatTime(date) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    clearAll() {
        this.notifications.forEach(notification => {
            notification.element.remove();
        });
        this.notifications = [];
    }
}
document.addEventListener('DOMContentLoaded', () => {
    if (!window.location.pathname.includes('chat.html')) {
        console.log('Initializing notification system...');
        window.notificationSystem = new NotificationSystem();
    } else {
        console.log('Skipping notification system - on chat.html');
    }
});