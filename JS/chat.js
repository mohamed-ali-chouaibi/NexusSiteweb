function getTranslation(key) {
    if (typeof t === 'function') {
        return t(key);
    }
    return null;
}
function navigateWithAnimation(url) {
    document.body.classList.add('page-exit');
    setTimeout(() => {
        window.location.href = url;
    }, 400);
}
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const messageArea = document.getElementById('messageArea');
const typingIndicator = document.getElementById('typingIndicator');
let voiceRecorder = null;
let recordingTimer = null;
let isRecordingVoice = false;
let isSelectionMode = false;
let selectedMessages = new Set();
function toggleSelectionMode() {
    isSelectionMode = !isSelectionMode;
    const chatContainer = document.querySelector('.chat-container');
    const selectBtn = document.getElementById('selectBtn');
    const selectionToolbar = document.getElementById('selectionToolbar');
    if (isSelectionMode) {
        chatContainer.classList.add('selection-mode');
        selectBtn.classList.add('active');
        selectionToolbar.style.display = 'flex';
        addCheckboxesToMessages();
    } else {
        exitSelectionMode();
    }
    updateSelectMessageOption();
}
function exitSelectionMode() {
    isSelectionMode = false;
    selectedMessages.clear();
    const chatContainer = document.querySelector('.chat-container');
    const selectBtn = document.getElementById('selectBtn');
    const selectionToolbar = document.getElementById('selectionToolbar');
    chatContainer.classList.remove('selection-mode');
    selectBtn.classList.remove('active');
    selectionToolbar.style.display = 'none';
    document.querySelectorAll('.message.selected').forEach(msg => {
        msg.classList.remove('selected');
    });
    updateSelectedCount();
}
function addCheckboxesToMessages() {
    const messages = document.querySelectorAll('.message');
    messages.forEach((message, index) => {
        addCheckboxToMessage(message, index);
    });
}
function addCheckboxToMessage(message, index = null) {
    if (!message.querySelector('.message-checkbox')) {
        const checkbox = document.createElement('div');
        checkbox.className = 'message-checkbox visible';
        checkbox.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                <polyline points="20,6 9,17 4,12"/>
            </svg>
        `;
        if (!message.dataset.messageId) {
            const timestamp = Date.now();
            const randomId = Math.random().toString(36).substr(2, 9);
            message.dataset.messageId = `msg-${timestamp}-${index !== null ? index : randomId}`;
        }
        checkbox.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleMessageSelection(message);
        });
        message.addEventListener('click', (e) => {
            if (isSelectionMode) {
                e.stopPropagation();
                toggleMessageSelection(message);
            }
        });
        message.appendChild(checkbox);
    }
}
function toggleMessageSelection(messageElement) {
    const messageId = messageElement.dataset.messageId;
    const checkbox = messageElement.querySelector('.message-checkbox');
    if (selectedMessages.has(messageId)) {
        selectedMessages.delete(messageId);
        messageElement.classList.remove('selected');
        checkbox.classList.remove('selected');
    } else {
        selectedMessages.add(messageId);
        messageElement.classList.add('selected');
        checkbox.classList.add('selected');
    }
    updateSelectedCount();
}
function updateSelectedCount() {
    const selectedCountElement = document.getElementById('selectedCount');
    if (selectedCountElement) {
        selectedCountElement.textContent = selectedMessages.size;
    }
}
function forwardSelectedMessages() {
    if (selectedMessages.size === 0) {
        alert(getTranslation('chat.pleaseSelectMessagesToForward') || 'Please select messages to forward');
        return;
    }
    const selectedMessageElements = Array.from(selectedMessages).map(id =>
        document.querySelector(`[data-message-id="${id}"]`)
    ).filter(Boolean);
    console.log('Forwarding messages:', selectedMessageElements.length);
    alert((getTranslation('chat.forwarding') || 'Forwarding') + ` ${selectedMessages.size} ` + (getTranslation('chat.messages') || 'message(s)'));
    exitSelectionMode();
}
function starSelectedMessages() {
    if (selectedMessages.size === 0) {
        alert(getTranslation('chat.pleaseSelectMessagesToStar') || 'Please select messages to star');
        return;
    }
    console.log('Starring messages:', selectedMessages.size);
    selectedMessages.forEach(messageId => {
        const messageElement = document.querySelector(`[data-message-id="${messageId}"]`);
        if (messageElement) {
            const messageBubble = messageElement.querySelector('.message-bubble');
            if (messageBubble && !messageBubble.querySelector('.star-indicator')) {
                const starIndicator = document.createElement('div');
                starIndicator.className = 'star-indicator';
                starIndicator.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2">
                        <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/>
                    </svg>
                `;
                starIndicator.style.cssText = `
                    position: absolute;
                    top: -8px;
                    right: -8px;
                    background: #FCD34D;
                    color: #92400E;
                    border-radius: 50%;
                    width: 20px;
                    height: 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                    z-index: 10;
                `;
                messageBubble.appendChild(starIndicator);
            }
        }
    });
    alert(getTranslation('chat.starredMessages').replace('{count}', selectedMessages.size) || `Starred ${selectedMessages.size} message(s)`);
    exitSelectionMode();
}
function deleteSelectedMessages() {
    if (selectedMessages.size === 0) {
        alert(getTranslation('chat.pleaseSelectMessagesToDelete') || 'Please select messages to delete');
        return;
    }
    const confirmDelete = confirm(getTranslation('chat.confirmDeleteMessages').replace('{count}', selectedMessages.size) || `Are you sure you want to delete ${selectedMessages.size} message(s)?`);
    if (!confirmDelete) return;
    selectedMessages.forEach(messageId => {
        const messageElement = document.querySelector(`[data-message-id="${messageId}"]`);
        if (messageElement) {
            messageElement.style.animation = 'messageSlideOut 0.3s ease forwards';
            setTimeout(() => {
                messageElement.remove();
            }, 300);
        }
    });
    if (window.chatSupabase && window.chatSupabase.deleteMessages) {
        window.chatSupabase.deleteMessages(Array.from(selectedMessages));
    }
    console.log('Deleted messages:', selectedMessages.size);
    exitSelectionMode();
}
function toggleSelectAll() {
    const allMessages = document.querySelectorAll('.message');
    const selectAllBtn = document.getElementById('selectAllBtn');
    if (selectedMessages.size === allMessages.length) {
        selectedMessages.clear();
        allMessages.forEach(msg => {
            msg.classList.remove('selected');
            const checkbox = msg.querySelector('.message-checkbox');
            if (checkbox) checkbox.classList.remove('selected');
        });
        selectAllBtn.classList.remove('active');
    } else {
        allMessages.forEach(msg => {
            if (msg.dataset.messageId) {
                selectedMessages.add(msg.dataset.messageId);
                msg.classList.add('selected');
                const checkbox = msg.querySelector('.message-checkbox');
                if (checkbox) checkbox.classList.add('selected');
            }
        });
        selectAllBtn.classList.add('active');
    }
    updateSelectedCount();
}
function copySelectedMessages() {
    if (selectedMessages.size === 0) {
        showNotification(getTranslation('chat.pleaseSelectMessagesToCopy') || 'Please select messages to copy', 'warning');
        return;
    }
    const selectedMessageElements = Array.from(selectedMessages).map(id =>
        document.querySelector(`[data-message-id="${id}"]`)
    ).filter(Boolean);
    let copiedText = '';
    selectedMessageElements.forEach((msgElement, index) => {
        const messageBubble = msgElement.querySelector('.message-bubble');
        const messageTime = msgElement.querySelector('.message-time');
        const isReceived = msgElement.classList.contains('received');
        if (messageBubble) {
            const sender = isReceived ? 'John Doe' : 'You';
            const time = messageTime ? messageTime.textContent.trim().split('\n')[0] : '';
            const content = messageBubble.textContent.trim();
            copiedText += `[${time}] ${sender}: ${content}`;
            if (index < selectedMessageElements.length - 1) {
                copiedText += '\n';
            }
        }
    });
    navigator.clipboard.writeText(copiedText).then(() => {
        showNotification((getTranslation('chat.copied') || 'Copied') + ` ${selectedMessages.size} ` + (getTranslation('chat.messagesToClipboard') || 'message(s) to clipboard'), 'success');
    }).catch(() => {
        showNotification(getTranslation('chat.failedToCopyMessages') || 'Failed to copy messages', 'error');
    });
}
function shareSelectedMessages() {
    if (selectedMessages.size === 0) {
        showNotification(getTranslation('chat.pleaseSelectMessagesToShare') || 'Please select messages to share', 'warning');
        return;
    }
    const selectedMessageElements = Array.from(selectedMessages).map(id =>
        document.querySelector(`[data-message-id="${id}"]`)
    ).filter(Boolean);
    let shareText = `Shared ${selectedMessages.size} message(s):\n\n`;
    selectedMessageElements.forEach((msgElement, index) => {
        const messageBubble = msgElement.querySelector('.message-bubble');
        const isReceived = msgElement.classList.contains('received');
        if (messageBubble) {
            const sender = isReceived ? 'John Doe' : 'You';
            const content = messageBubble.textContent.trim();
            shareText += `${sender}: ${content}`;
            if (index < selectedMessageElements.length - 1) {
                shareText += '\n';
            }
        }
    });
    if (navigator.share) {
        navigator.share({
            title: 'Chat Messages',
            text: shareText
        }).then(() => {
            showNotification(getTranslation('chat.messagesSharedSuccessfully') || 'Messages shared successfully', 'success');
        }).catch(() => {
            showNotification(getTranslation('chat.shareCancelled') || 'Share cancelled', 'info');
        });
    } else {
        navigator.clipboard.writeText(shareText).then(() => {
            showNotification(getTranslation('chat.messagesCopiedForSharing') || 'Messages copied to clipboard for sharing', 'success');
        });
    }
}
function showSelectedMessagesInfo() {
    if (selectedMessages.size === 0) {
        showNotification(getTranslation('chat.pleaseSelectMessagesToViewInfo') || 'Please select messages to view info', 'warning');
        return;
    }
    const selectedMessageElements = Array.from(selectedMessages).map(id =>
        document.querySelector(`[data-message-id="${id}"]`)
    ).filter(Boolean);
    let sentCount = 0;
    let receivedCount = 0;
    let totalChars = 0;
    let hasImages = false;
    let hasFiles = false;
    selectedMessageElements.forEach(msgElement => {
        if (msgElement.classList.contains('sent')) {
            sentCount++;
        } else {
            receivedCount++;
        }
        const messageBubble = msgElement.querySelector('.message-bubble');
        if (messageBubble) {
            totalChars += messageBubble.textContent.trim().length;
            if (messageBubble.querySelector('img')) hasImages = true;
            if (messageBubble.querySelector('.file-attachment')) hasFiles = true;
        }
    });
    let infoText = `${getTranslation('chat.selectedMessagesInfo') || 'Selected Messages Info:'}\n\n`;
    infoText += `${getTranslation('chat.totalMessages').replace('{count}', selectedMessages.size) || `Total: ${selectedMessages.size} messages`}\n`;
    infoText += `${getTranslation('chat.sentByYou').replace('{count}', sentCount) || `Sent by you: ${sentCount}`}\n`;
    infoText += `${getTranslation('chat.received').replace('{count}', receivedCount) || `Received: ${receivedCount}`}\n`;
    infoText += `${getTranslation('chat.totalCharacters').replace('{count}', totalChars) || `Total characters: ${totalChars}`}\n`;
    if (hasImages) infoText += `${getTranslation('chat.containsImages') || 'Contains images: Yes'}\n`;
    if (hasFiles) infoText += `${getTranslation('chat.containsFiles') || 'Contains files: Yes'}\n`;
    alert(infoText);
}
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span class="notification-icon">
                ${type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️'}
            </span>
            <span class="notification-message">${message}</span>
        </div>
    `;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#10B981' : type === 'error' ? '#EF4444' : type === 'warning' ? '#F59E0B' : '#3B82F6'};
        color: white;
        padding: 12px 20px;
        border-radius: 12px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        animation: slideInRight 0.3s ease;
        max-width: 300px;
        font-size: 14px;
        font-weight: 500;
    `;
    document.body.appendChild(notification);
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease forwards';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}
document.addEventListener('keydown', (e) => {
    if (isSelectionMode) {
        if (e.ctrlKey || e.metaKey) {
            switch (e.key.toLowerCase()) {
                case 'a':
                    e.preventDefault();
                    toggleSelectAll();
                    break;
                case 'c':
                    e.preventDefault();
                    copySelectedMessages();
                    break;
                case 'd':
                    e.preventDefault();
                    deleteSelectedMessages();
                    break;
            }
        }
        if (e.key === 'Escape') {
            exitSelectionMode();
        }
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !isSelectionMode) {
        e.preventDefault();
        toggleSelectionMode();
    }
});
if (messageInput) {
    messageInput.addEventListener('input', function () {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
        if (this.value.trim().length > 0) {
            sendBtn.style.background = 'linear-gradient(135deg, #10B981, #059669)';
            sendBtn.querySelector('.send-icon').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22,2 15,22 11,13 2,9 22,2"/></svg>';
        } else {
            sendBtn.style.background = 'linear-gradient(135deg, #64748B, #475569)';
            sendBtn.querySelector('.send-icon').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
        }
    });
    messageInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            const text = this.value.trim();
            if (text.length > 0) {
                handleSendMessage();
            }
        }
    });
}
if (sendBtn) {
    sendBtn.addEventListener('click', () => {
        const text = messageInput.value.trim();
        if (text.length > 0) {
            handleSendMessage();
        } else {
            handleVoiceMessage();
        }
    });
    let pressTimer;
    sendBtn.addEventListener('mousedown', () => {
        if (messageInput.value.trim().length === 0) {
            pressTimer = setTimeout(() => {
                startVoiceRecording();
            }, 200);
        }
    });
    sendBtn.addEventListener('mouseup', () => {
        clearTimeout(pressTimer);
        if (isRecordingVoice) {
            stopVoiceRecording();
        }
    });
    sendBtn.addEventListener('mouseleave', () => {
        clearTimeout(pressTimer);
        if (isRecordingVoice) {
            cancelVoiceRecording();
        }
    });
}
async function handleSendMessage() {
    const text = messageInput.value.trim();
    if (text.length === 0) return;
    const replyToMessageId = window.replyToMessageId || null;
    if (window.chatSupabase && window.chatSupabase.sendMessage) {
        const message = await window.chatSupabase.sendMessage(text, null, 'text', replyToMessageId);
        if (message) {
            window.chatSupabase.appendMessageToUI(message, true);
        }
        if (replyToMessageId) {
            closeReplyPreview();
        }
        messageInput.value = '';
        messageInput.style.height = 'auto';
        sendBtn.style.background = 'linear-gradient(135deg, #64748B, #475569)';
        sendBtn.querySelector('.send-icon').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
        return;
    }
    sendMessageDemo();
}
function sendMessageDemo() {
    const text = messageInput.value.trim();
    if (text.length === 0) return;
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message sent';
    messageDiv.dataset.messageId = `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    messageDiv.innerHTML = `
        <div class="message-content">
            <div class="message-bubble sent-bubble">
                ${text}
            </div>
            <div class="message-time">
                ${getCurrentTime()}
                <span class="read-receipt">
                    <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='8' fill='%233B82F6'/%3E%3C/svg%3E" alt="Read" class="receipt-avatar">
                </span>
            </div>
        </div>
    `;
    messageArea.appendChild(messageDiv);
    if (isSelectionMode) {
        addCheckboxToMessage(messageDiv);
    }
    messageInput.value = '';
    messageInput.style.height = 'auto';
    sendBtn.style.background = 'linear-gradient(135deg, #64748B, #475569)';
    sendBtn.querySelector('.send-icon').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
    messageArea.scrollTop = messageArea.scrollHeight;
}
function getCurrentTime() {
    const now = new Date();
    let hours = now.getHours();
    const minutes = now.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const minutesStr = minutes < 10 ? '0' + minutes : minutes;
    return `${hours}:${minutesStr} ${ampm}`;
}
function showTypingIndicator() {
    typingIndicator.style.display = 'flex';
    messageArea.scrollTop = messageArea.scrollHeight;
    setTimeout(() => {
        typingIndicator.style.display = 'none';
    }, 2000);
}
const smartReplyBtns = document.querySelectorAll('.smart-reply-btn');
smartReplyBtns.forEach(btn => {
    btn.addEventListener('click', function () {
        messageInput.value = this.textContent.trim();
        messageInput.focus();
        messageInput.dispatchEvent(new Event('input'));
    });
});
const attachBtn = document.getElementById('attachBtn');
const attachMenu = document.getElementById('attachMenu');
const cameraInput = document.getElementById('cameraInput');
const galleryInput = document.getElementById('galleryInput');
const gifModal = document.getElementById('gifModal');
const gifCloseBtn = document.getElementById('gifCloseBtn');
const gifGrid = document.getElementById('gifGrid');
const gifSearch = document.getElementById('gifSearch');
if (attachBtn && attachMenu) {
    attachBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        attachBtn.classList.toggle('active');
        attachMenu.classList.toggle('active');
    });
    document.addEventListener('click', function (e) {
        if (!attachMenu.contains(e.target) && e.target !== attachBtn) {
            attachBtn.classList.remove('active');
            attachMenu.classList.remove('active');
        }
    });
    const attachMenuItems = document.querySelectorAll('.attach-menu-item');
    attachMenuItems.forEach(item => {
        item.addEventListener('click', function () {
            const action = this.getAttribute('data-action');
            if (action === 'gif') {
                openGifPicker();
            } else if (action === 'camera') {
                cameraInput.click();
            } else if (action === 'gallery') {
                galleryInput.click();
            } else if (action === 'document') {
                documentInput.click();
            }
            attachBtn.classList.remove('active');
            attachMenu.classList.remove('active');
        });
    });
}
if (cameraInput) {
    cameraInput.addEventListener('change', function (e) {
        const file = e.target.files[0];
        if (file) {
            handleImageUpload(file, '<svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg> Photo');
        }
        cameraInput.value = '';
    });
}
if (galleryInput) {
    galleryInput.addEventListener('change', function (e) {
        const files = Array.from(e.target.files);
        files.forEach(file => {
            if (file.type.startsWith('image/')) {
                handleImageUpload(file, '<svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg> Image');
            } else if (file.type.startsWith('video/')) {
                handleVideoUpload(file);
            }
        });
        galleryInput.value = '';
    });
}
const documentInput = document.getElementById('documentInput');
if (documentInput) {
    documentInput.addEventListener('change', async function (e) {
        const file = e.target.files[0];
        if (file) {
            await handleDocumentUpload(file);
        }
        documentInput.value = '';
    });
}
async function handleDocumentUpload(file) {
    if (window.chatSupabase && window.chatSupabase.uploadAndSendDocument) {
        const uploading = document.createElement('div');
        uploading.className = 'message sent';
        uploading.innerHTML = `
            <div class="message-content">
                <div class="message-bubble sent-bubble">
                    ${getTranslation('chat.uploadingDocument') || 'Uploading document...'} <svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v6m0 6v6m11-7h-6m-6 0H1"/></svg>
                </div>
            </div>
        `;
        messageArea.appendChild(uploading);
        messageArea.scrollTop = messageArea.scrollHeight;
        const success = await window.chatSupabase.uploadAndSendDocument(file);
        messageArea.removeChild(uploading);
        if (!success) {
            alert(getTranslation('chat.failedToUploadDocument') || 'Failed to upload document');
        }
        return;
    }
}
async function handleImageUpload(file, label) {
    if (window.chatSupabase && window.chatSupabase.uploadAndSendImage) {
        const uploading = document.createElement('div');
        uploading.className = 'message sent';
        uploading.innerHTML = `
            <div class="message-content">
                <div class="message-bubble sent-bubble">
                    ${getTranslation('chat.uploadingImage') || 'Uploading image...'} <svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v6m0 6v6m11-7h-6m-6 0H1"/></svg>
                </div>
            </div>
        `;
        messageArea.appendChild(uploading);
        messageArea.scrollTop = messageArea.scrollHeight;
        const success = await window.chatSupabase.uploadAndSendImage(file);
        messageArea.removeChild(uploading);
        if (!success) {
            alert(getTranslation('chat.failedToUploadImage') || 'Failed to upload image');
        }
        return;
    }
    const reader = new FileReader();
    reader.onload = function (e) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message sent';
        messageDiv.innerHTML = `
            <div class="message-content">
                <div class="message-bubble sent-bubble">
                    <img src="${e.target.result}" alt="Uploaded" style="max-width: 100%; border-radius: 12px; display: block;">
                </div>
                <div class="message-time">
                    ${getCurrentTime()}
                </div>
            </div>
        `;
        messageArea.appendChild(messageDiv);
        messageArea.scrollTop = messageArea.scrollHeight;
    };
    reader.readAsDataURL(file);
}
function handleVideoUpload(file) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message sent';
    messageDiv.innerHTML = `
        <div class="message-content">
            <div class="message-bubble sent-bubble">
                <svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg> ${getTranslation('chat.videoSent') || 'Video sent'} (${(file.size / 1024 / 1024).toFixed(2)} MB)
            </div>
            <div class="message-time">
                ${getCurrentTime()}
                <span class="read-receipt">
                    <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='8' fill='%233B82F6'/%3E%3C/svg%3E" alt="Read" class="receipt-avatar">
                </span>
            </div>
        </div>
    `;
    messageArea.appendChild(messageDiv);
    messageArea.scrollTop = messageArea.scrollHeight;
}
function openGifPicker() {
    gifModal.classList.add('active');
}
function closeGifPicker() {
    gifModal.classList.remove('active');
    gifSearch.value = '';
}
if (gifCloseBtn) {
    gifCloseBtn.addEventListener('click', closeGifPicker);
}
if (gifModal) {
    gifModal.addEventListener('click', function (e) {
        if (e.target === gifModal) {
            closeGifPicker();
        }
    });
}
if (gifGrid) {
    gifGrid.addEventListener('click', function (e) {
        const gifItem = e.target.closest('.gif-item');
        if (gifItem) {
            const gifType = gifItem.getAttribute('data-gif');
            sendGif(gifType);
            closeGifPicker();
        }
    });
}
function sendGif(gifType) {
    const gifSvgs = {
        'thumbs-up': '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>',
        'heart': '<svg width="60" height="60" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
        'laugh': '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>',
        'celebrate': '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 18a5 5 0 0 0-10 0"/><line x1="12" y1="2" x2="12" y2="9"/><line x1="4.22" y1="10.22" x2="5.64" y2="11.64"/><line x1="1" y1="18" x2="3" y2="18"/><line x1="21" y1="18" x2="23" y2="18"/><line x1="18.36" y1="11.64" x2="19.78" y2="10.22"/><line x1="23" y1="22" x2="1" y2="22"/><polyline points="8,6 12,2 16,6"/></svg>',
        'fire': '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
        'clap': '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 13h2l3-3 2-2 3-3"/><path d="M7 12L4 9l-1-1"/><path d="M5 11l2 2"/><path d="M17 12l2 2 1 1"/><path d="M19 11l-2 2"/></svg>',
        'hundred': '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="7"/><polyline points="8.21,13.89 7,23 12,20 17,23 15.79,13.88"/></svg>',
        'sparkles': '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/></svg>',
        'rocket': '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>',
        'strong': '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2v6h.01L6 8.01 10 8l4-4-.01-.01A10 10 0 1 1 4.99 8H5l-.01-.01A10 10 0 1 1 15 4l-4 4H6.01L6 8V2z"/></svg>',
        'target': '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
        'lightning': '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13,2 3,14 12,14 11,22 21,10 12,10 13,2"/></svg>'
    };
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message sent';
    messageDiv.innerHTML = `
        <div class="message-content">
            <div class="message-bubble sent-bubble" style="padding: 20px; display: flex; align-items: center; justify-content: center;">
                ${gifSvgs[gifType] || gifSvgs['thumbs-up']}
            </div>
            <div class="message-time">
                ${getCurrentTime()}
                <span class="read-receipt">
                    <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='8' fill='%233B82F6'/%3E%3C/svg%3E" alt="Read" class="receipt-avatar">
                </span>
            </div>
        </div>
    `;
    messageArea.appendChild(messageDiv);
    messageArea.scrollTop = messageArea.scrollHeight;
}
if (gifSearch) {
    gifSearch.addEventListener('input', function () {
        const searchTerm = this.value.toLowerCase();
        const gifItems = document.querySelectorAll('.gif-item');
        gifItems.forEach(item => {
            const emoji = item.getAttribute('data-gif');
            item.style.display = 'flex';
        });
    });
}
const emojiBtn = document.getElementById('emojiBtn');
const emojiPicker = document.getElementById('emojiPicker');
const emojiGrid = document.getElementById('emojiGrid');
const emojiCategories = document.querySelectorAll('.emoji-category');
const emojiData = {
    smileys: ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙', '🥲', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😶‍🌫️', '😏', '😒', '🙄', '😬', '😮‍💨', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵', '🥶', '🥴', '😵', '😵‍💫', '🤯', '🤠', '🥳', '🥸', '😎', '🤓', '🧐', '😕', '😟', '🙁', '☹️', '😮', '😯', '😲', '😳', '🥺', '😦', '😧', '😨', '😰', '😥', '😢', '😭', '😱', '😖', '😣', '😞', '😓', '😩', '😫', '🥱', '😤', '😡', '😠', '🤬', '😈', '👿', '💀', '☠️', '💩', '🤡', '👹', '👺', '👻', '👽', '👾', '🤖', '😺', '😸', '😹', '😻', '😼', '😽', '🙀', '😿', '😾'],
    gestures: ['👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💅', '🤳', '💪', '🦾', '🦿', '🦵', '🦶', '👂', '🦻', '👃', '🧠', '🫀', '🫁', '🦷', '🦴', '👀', '👁️', '👅', '👄', '💋', '🩸'],
    hearts: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️', '✝️', '☪️', '🕉️', '☸️', '✡️', '🔯', '🕎', '☯️', '☦️', '🛐', '⛎', '♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓', '🆔', '⚛️', '🉑', '☢️', '☣️', '📴', '📳', '🈶', '🈚', '🈸', '🈺', '🈷️', '✴️', '🆚', '💮', '🉐', '㊙️', '㊗️', '🈴', '🈵', '🈹', '🈲', '🅰️', '🅱️', '🆎', '🆑', '🅾️', '🆘'],
    animals: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐽', '🐸', '🐵', '🙈', '🙉', '🙊', '🐒', '🐔', '🐧', '🐦', '🐤', '🐣', '🐥', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🪱', '🐛', '🦋', '🐌', '🐞', '🐜', '🪰', '🪲', '🪳', '🦟', '🦗', '🕷️', '🕸️', '🦂', '🐢', '🐍', '🦎', '🦖', '🦕', '🐙', '🦑', '🦐', '🦞', '🦀', '🐡', '🐠', '🐟', '🐬', '🐳', '🐋', '🦈', '🐊', '🐅', '🐆', '🦓', '🦍', '🦧', '🐘', '🦣', '🦏', '🦛', '🐪', '🐫', '🦒', '🦘', '🦬', '🐃', '🐂', '🐄', '🐎', '🐖', '🐏', '🐑', '🦙', '🐐', '🦌', '🐕', '🐩', '🦮', '🐕‍🦺', '🐈', '🐈‍⬛', '🪶', '🐓', '🦃', '🦤', '🦚', '🦜', '🦢', '🦩', '🕊️', '🐇', '🦝', '🦨', '🦡', '🦫'],
    food: ['🍕', '🍔', '🍟', '🌭', '🍿', '🧈', '🥓', '🥚', '🍳', '🧇', '🥞', '🧈', '🍞', '🥐', '🥨', '🥯', '🥖', '🧀', '🥗', '🥙', '🥪', '🌮', '🌯', '🥫', '🍝', '🍜', '🍲', '🍛', '🍣', '🍱', '🥟', '🍤', '🍙', '🍚', '🍘', '🍥', '🥠', '🥮', '🍢', '🍡', '🍧', '🍨', '🍦', '🥧', '🧁', '🍰', '🎂', '🍮', '🍭', '🍬', '🍫', '🍿', '🍩', '🍪', '🌰', '🥜', '🍯', '🥛', '🍼', '☕', '🍵', '🧃', '🥤', '🧋', '🍶', '🍺', '🍻', '🥂', '🍷', '🥃', '🍸', '🍹', '🧉', '🍾', '🧊', '🥄', '🍴', '🍽️', '🥣', '🥡', '🥢', '🧂'],
    activities: ['⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🪀', '🏓', '🏸', '🏒', '🏑', '🥍', '🏏', '🥅', '⛳', '🪁', '🏹', '🎣', '🤿', '🥊', '🥋', '🎽', '🛹', '🛼', '🛷', '⛸️', '🥌', '🎿', '⛷️', '🏂', '🪂', '🏋️‍♀️', '🏋️', '🏋️‍♂️', '🤼‍♀️', '🤼', '🤼‍♂️', '🤸‍♀️', '🤸', '🤸‍♂️', '⛹️‍♀️', '⛹️', '⛹️‍♂️', '🤺', '🤾‍♀️', '🤾', '🤾‍♂️', '🏌️‍♀️', '🏌️', '🏌️‍♂️', '🏇', '🧘‍♀️', '🧘', '🧘‍♂️', '🏄‍♀️', '🏄', '🏄‍♂️', '🏊‍♀️', '🏊', '🏊‍♂️', '🤽‍♀️', '🤽', '🤽‍♂️', '🚣‍♀️', '🚣', '🚣‍♂️', '🧗‍♀️', '🧗', '🧗‍♂️', '🚵‍♀️', '🚵', '🚵‍♂️', '🚴‍♀️', '🚴', '🚴‍♂️', '🏆', '🥇', '🥈', '🥉', '🏅', '🎖️', '🏵️', '🎗️', '🎫', '🎟️', '🎪', '🤹‍♀️', '🤹', '🤹‍♂️', '🎭', '🩰', '🎨', '🎬', '🎤', '🎧', '🎼', '🎵', '🎶', '🥁', '🪘', '🎹', '🎷', '🎺', '🪗', '🎸', '🪕', '🎻', '🎲', '♠️', '♥️', '♦️', '♣️', '♟️', '🃏', '🀄', '🎴'],
    travel: ['✈️', '🚀', '🛸', '🚁', '🛶', '⛵', '🚤', '🛥️', '🛳️', '⛴️', '🚢', '⚓', '🪝', '⛽', '🚧', '🚦', '🚥', '🚏', '🗺️', '🗿', '🗽', '🗼', '🏰', '🏯', '🏟️', '🎡', '🎢', '🎠', '⛲', '⛱️', '🏖️', '🏝️', '🏜️', '🌋', '⛰️', '🏔️', '🗻', '🏕️', '⛺', '🛖', '🏠', '🏡', '🏘️', '🏚️', '🏗️', '🏭', '🏢', '🏬', '🏣', '🏤', '🏥', '🏦', '🏨', '🏪', '🏫', '🏩', '💒', '🏛️', '⛪', '🕌', '🛕', '🕍', '⛩️', '🕋', '⛲', '⛱️', '🌁', '🌃', '🏙️', '🌄', '🌅', '🌆', '🌇', '🌉', '♨️', '🎠', '🎡', '🎢', '💈', '🎪', '🚂', '🚃', '🚄', '🚅', '🚆', '🚇', '🚈', '🚉', '🚊', '🚝', '🚞', '🚋', '🚌', '🚍', '🚎', '🚐', '🚑', '🚒', '🚓', '🚔', '🚕', '🚖', '🚗', '🚘', '🚙', '🛻', '🚚', '🚛', '🚜', '🏎️', '🏍️', '🛵', '🦽', '🦼', '🛺', '🚲', '🛴', '🛹', '🛼', '🚁', '🚟', '🚠', '🚡', '🛰️', '🚀', '🛸'],
    objects: ['💡', '🔦', '🕯️', '🪔', '🧯', '🛢️', '💸', '💵', '💴', '💶', '💷', '🪙', '💰', '💳', '💎', '⚖️', '🪜', '🧰', '🪛', '🔧', '🔨', '⚒️', '🛠️', '⛏️', '🪚', '🔩', '⚙️', '🪤', '🧱', '⛓️', '🧲', '🔫', '💣', '🧨', '🪓', '🔪', '🗡️', '⚔️', '🛡️', '🚬', '⚰️', '🪦', '⚱️', '🏺', '🔮', '📿', '🧿', '💈', '⚗️', '🔭', '🔬', '🕳️', '🩹', '🩺', '💊', '💉', '🩸', '🧬', '🦠', '🧫', '🧪', '🌡️', '🧹', '🪠', '🧽', '🧴', '🛎️', '🔑', '🗝️', '🚪', '🪑', '🛋️', '🛏️', '🛌', '🧸', '🪆', '🖼️', '🪞', '🪟', '🛍️', '🛒', '🎁', '🎈', '🎏', '🎀', '🪄', '🪅', '🎊', '🎉', '🎎', '🏮', '🎐', '🧧', '✉️', '📩', '📨', '📧', '💌', '📥', '📤', '📦', '🏷️', '🪧', '📪', '📫', '📬', '📭', '📮', '📯', '📜', '📃', '📄', '📑', '🧾', '📊', '📈', '📉', '🗒️', '🗓️', '📅', '📆', '📋', '📌', '📍', '📎', '🖇️', '📏', '📐', '✂️', '🗃️', '🗄️', '🗑️', '🔒', '🔓', '🔏', '🔐', '🔑', '🗝️', '🔨', '🪓', '⛏️', '⚒️', '🛠️', '🗡️', '⚔️', '🔫', '🪃', '🏹', '🛡️', '🪚', '🔧', '🪛', '🔩', '⚙️', '🗜️', '⚖️', '🦯', '🔗', '⛓️', '🪝', '🧰', '🧲', '🪜', '🧪', '🧫', '🧬', '🔬', '🔭', '📡', '💉', '🩸', '💊', '🩹', '🩺', '🪞', '🪟', '🛏️', '🛋️', '🪑', '🚽', '🪠', '🚿', '🛁', '🪤', '🪒', '🧴', '🧷', '🧹', '🧺', '🧻', '🪣', '🧼', '🪥', '🧽', '🧯', '🛒', '🚬'],
    nature: ['🌿', '🍀', '🍃', '🍂', '🍁', '🌾', '🌱', '🌲', '🌳', '🌴', '🌵', '🌶️', '🥕', '🌽', '🥒', '🥬', '🥦', '🧄', '🧅', '🍄', '🥜', '🌰', '🍞', '🥐', '🥖', '🫓', '🥨', '🥯', '🥞', '🧇', '🧀', '🍖', '🍗', '🥩', '🥓', '🍔', '🍟', '🍕', '🌭', '🥪', '🌮', '🌯', '🫔', '🥙', '🧆', '🥚', '🍳', '🥘', '🍲', '🫕', '🥣', '🥗', '🍿', '🧈', '🧂', '🥫', '🍱', '🍘', '🍙', '🍚', '🍛', '🍜', '🍝', '🍠', '🍢', '🍣', '🍤', '🍥', '🥮', '🍡', '🥟', '🥠', '🥡', '🦀', '🦞', '🦐', '🦑', '🐙', '🦪', '🍧', '🍨', '🍦', '🥧', '🧁', '🍰', '🎂', '🍮', '🍭', '🍬', '🍫', '🍿', '🍩', '🍪', '🌰', '🥜', '🍯'],
    symbols: ['🔥', '💥', '💫', '💦', '💨', '🕳️', '💣', '💤', '👁️‍🗨️', '🗨️', '🗯️', '💭', '💬', '👁️‍🗨️', '🔇', '🔈', '🔉', '🔊', '📢', '📣', '📯', '🔔', '🔕', '🎵', '🎶', '💹', '🏧', '🚮', '🚰', '♿', '🚹', '🚺', '🚻', '🚼', '🚾', '🛂', '🛃', '🛄', '🛅', '⚠️', '🚸', '⛔', '🚫', '🚳', '🚭', '🚯', '🚱', '🚷', '📵', '🔞', '☢️', '☣️', '⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️', '↕️', '↔️', '↩️', '↪️', '⤴️', '⤵️', '🔃', '🔄', '🔙', '🔚', '🔛', '🔜', '🔝', '🛐', '⚛️', '🕉️', '✡️', '☸️', '☯️', '✝️', '☦️', '☪️', '☮️', '🕎', '🔯', '♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓', '⛎', '🔀', '🔁', '🔂', '▶️', '⏩', '⏭️', '⏯️', '◀️', '⏪', '⏮️', '🔼', '⏫', '🔽', '⏬', '⏸️', '⏹️', '⏺️', '⏏️', '🎦', '🔅', '🔆', '📶', '📳', '📴', '♀️', '♂️', '⚧️', '✖️', '➕', '➖', '➗', '♾️', '‼️', '⁉️', '❓', '❔', '❕', '❗', '〰️', '💱', '💲', '⚕️', '♻️', '⚜️', '🔱', '📛', '🔰', '⭕', '✅', '☑️', '✔️', '❌', '❎', '➰', '➿', '〽️', '✳️', '✴️', '❇️', '©️', '®️', '™️'],
    flags: ['🏳️', '🏴', '🏁', '🚩', '🏳️‍🌈', '🏳️‍⚧️', '🏴‍☠️', '🇦🇫', '🇦🇽', '🇦🇱', '🇩🇿', '🇦🇸', '🇦🇩', '🇦🇴', '🇦🇮', '🇦🇶', '🇦🇬', '🇦🇷', '🇦🇲', '🇦🇼', '🇦🇺', '🇦🇹', '🇦🇿', '🇧🇸', '🇧🇭', '🇧🇩', '🇧🇧', '🇧🇾', '🇧🇪', '🇧🇿', '🇧🇯', '🇧🇲', '🇧🇹', '🇧🇴', '🇧🇦', '🇧🇼', '🇧🇷', '🇮🇴', '🇻🇬', '🇧🇳', '🇧🇬', '🇧🇫', '🇧🇮', '🇰🇭', '🇨🇲', '🇨🇦', '🇮🇨', '🇨🇻', '🇧🇶', '🇰🇾', '🇨🇫', '🇹🇩', '🇨🇱', '🇨🇳', '🇨🇽', '🇨🇨', '🇨🇴', '🇰🇲', '🇨🇬', '🇨🇩', '🇨🇰', '🇨🇷', '🇨🇮', '🇭🇷', '🇨🇺', '🇨🇼', '🇨🇾', '🇨🇿', '🇩🇰', '🇩🇯', '🇩🇲', '🇩🇴', '🇪🇨', '🇪🇬', '🇸🇻', '🇬🇶', '🇪🇷', '🇪🇪', '🇪🇹', '🇪🇺', '🇫🇰', '🇫🇴', '🇫🇯', '🇫🇮', '🇫🇷', '🇬🇫', '🇵🇫', '🇹🇫', '🇬🇦', '🇬🇲', '🇬🇪', '🇩🇪', '🇬🇭', '🇬🇮', '🇬🇷', '🇬🇱', '🇬🇩', '🇬🇵', '🇬🇺', '🇬🇹', '🇬🇬', '🇬🇳', '🇬🇼', '🇬🇾', '🇭🇹', '🇭🇳', '🇭🇰', '🇭🇺', '🇮🇸', '🇮🇳', '🇮🇩', '🇮🇷', '🇮🇶', '🇮🇪', '🇮🇲', '🇮🇱', '🇮🇹', '🇯🇲', '🇯🇵', '🎌', '🇯🇪', '🇯🇴', '🇰🇿', '🇰🇪', '🇰🇮', '🇽🇰', '🇰🇼', '🇰🇬', '🇱🇦', '🇱🇻', '🇱🇧', '🇱🇸', '🇱🇷', '🇱🇾', '🇱🇮', '🇱🇹', '🇱🇺', '🇲🇴', '🇲🇰', '🇲🇬', '🇲🇼', '🇲🇾', '🇲🇻', '🇲🇱', '🇲🇹', '🇲🇭', '🇲🇶', '🇲🇷', '🇲🇺', '🇾🇹', '🇲🇽', '🇫🇲', '🇲🇩', '🇲🇨', '🇲🇳', '🇲🇪', '🇲🇸', '🇲🇦', '🇲🇿', '🇲🇲', '🇳🇦', '🇳🇷', '🇳🇵', '🇳🇱', '🇳🇨', '🇳🇿', '🇳🇮', '🇳🇪', '🇳🇬', '🇳🇺', '🇳🇫', '🇰🇵', '🇲🇵', '🇳🇴', '🇴🇲', '🇵🇰', '🇵🇼', '🇵🇸', '🇵🇦', '🇵🇬', '🇵🇾', '🇵🇪', '🇵🇭', '🇵🇳', '🇵🇱', '🇵🇹', '🇵🇷', '🇶🇦', '🇷🇪', '🇷🇴', '🇷🇺', '🇷🇼', '🇼🇸', '🇸🇲', '🇸🇹', '🇸🇦', '🇸🇳', '🇷🇸', '🇸🇨', '🇸🇱', '🇸🇬', '🇸🇽', '🇸🇰', '🇸🇮', '🇬🇸', '🇸🇧', '🇸🇴', '🇿🇦', '🇰🇷', '🇸🇸', '🇪🇸', '🇱🇰', '🇧🇱', '🇸🇭', '🇰🇳', '🇱🇨', '🇲🇫', '🇵🇲', '🇻🇨', '🇸🇩', '🇸🇷', '🇸🇿', '🇸🇪', '🇨🇭', '🇸🇾', '🇹🇼', '🇹🇯', '🇹🇿', '🇹🇭', '🇹🇱', '🇹🇬', '🇹🇰', '🇹🇴', '🇹🇹', '🇹🇳', '🇹🇷', '🇹🇲', '🇹🇨', '🇹🇻', '🇻🇮', '🇺🇬', '🇺🇦', '🇦🇪', '🇬🇧', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', '🏴󠁧󠁢󠁷󠁬󠁳󠁿', '🇺🇳', '🇺🇸', '🇺🇾', '🇺🇿', '🇻🇺', '🇻🇦', '🇻🇪', '🇻🇳', '🇼🇫', '🇪🇭', '🇾🇪', '🇿🇲', '🇿🇼']
};
let currentCategory = 'smileys';
function populateEmojis(category) {
    emojiGrid.innerHTML = '';
    const emojis = emojiData[category] || emojiData.smileys;
    emojis.forEach(emoji => {
        const emojiItem = document.createElement('div');
        emojiItem.className = 'emoji-item';
        emojiItem.textContent = emoji;
        emojiItem.addEventListener('click', function () {
            insertEmoji(emoji);
        });
        emojiGrid.appendChild(emojiItem);
    });
}
function insertEmoji(emoji) {
    const cursorPos = messageInput.selectionStart;
    const textBefore = messageInput.value.substring(0, cursorPos);
    const textAfter = messageInput.value.substring(cursorPos);
    messageInput.value = textBefore + emoji + textAfter;
    messageInput.focus();
    const newPos = cursorPos + emoji.length;
    messageInput.setSelectionRange(newPos, newPos);
    messageInput.dispatchEvent(new Event('input'));
}
if (emojiBtn) {
    emojiBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        emojiPicker.classList.toggle('active');
        if (emojiPicker.classList.contains('active')) {
            populateEmojis(currentCategory);
        }
    });
}
emojiCategories.forEach(btn => {
    btn.addEventListener('click', function () {
        emojiCategories.forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        currentCategory = this.getAttribute('data-category');
        populateEmojis(currentCategory);
    });
});
document.addEventListener('click', function (e) {
    if (!emojiPicker.contains(e.target) && e.target !== emojiBtn) {
        emojiPicker.classList.remove('active');
    }
});
const storyCards = document.querySelectorAll('.story-card');
storyCards.forEach(card => {
    card.addEventListener('click', function () {
        alert(getTranslation('chat.viewingStoryDemo') || 'Viewing story... (Demo only)');
    });
});
const actionIconBtns = document.querySelectorAll('.action-icon-btn');
actionIconBtns.forEach(btn => {
    if (btn.id === 'moreOptionsBtn') return;
    btn.addEventListener('click', function () {
        const action = this.title;
        if (action === 'Voice Call') {
            startVoiceCall();
        } else if (action === 'Video Call') {
            startVideoCall();
        }
    });
});
function startVoiceCall() {
    if (!window.chatSupabase || !window.chatSupabase.getOtherUser()) {
        showNotification(getTranslation('chat.unableToStartCall') || 'Unable to start call', 'error');
        return;
    }
    const otherUser = window.chatSupabase.getOtherUser();
    const callScreen = document.createElement('div');
    callScreen.id = 'callScreen';
    callScreen.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: linear-gradient(135deg, #EC4899, #A855F7);
        z-index: 10003;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        padding: 60px 20px;
        animation: fadeIn 0.3s ease;
    `;
    const initials = otherUser.full_name
        ? otherUser.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
        : 'U';
    const avatarUrl = otherUser.profile_picture_url ||
        `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='150' height='150' viewBox='0 0 150 150'%3E%3Ccircle cx='75' cy='75' r='75' fill='white'/%3E%3Ctext x='75' y='95' font-size='60' fill='%23EC4899' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
    callScreen.innerHTML = `
        <div style="text-align: center;">
            <div style="color: rgba(255, 255, 255, 0.8); font-size: 14px; margin-bottom: 40px;">Voice Call</div>
            <img src="${avatarUrl}" style="
                width: 150px;
                height: 150px;
                border-radius: 50%;
                margin-bottom: 24px;
                box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
            ">
            <h2 style="color: white; font-size: 28px; margin: 0 0 8px 0;">${otherUser.full_name || 'User'}</h2>
            <p style="color: rgba(255, 255, 255, 0.8); font-size: 16px; margin: 0;" id="callStatus">Calling...</p>
            <p style="color: rgba(255, 255, 255, 0.6); font-size: 14px; margin: 8px 0 0 0;" id="callTimer">00:00</p>
        </div>
        <div style="display: flex; gap: 24px; align-items: center;">
            <button onclick="toggleMute()" id="muteBtn" style="
                width: 60px;
                height: 60px;
                border-radius: 50%;
                background: rgba(255, 255, 255, 0.2);
                border: none;
                color: white;
                font-size: 24px;
                cursor: pointer;
                transition: all 0.3s ease;
            ">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                    <line x1="12" y1="19" x2="12" y2="23"/>
                    <line x1="8" y1="23" x2="16" y2="23"/>
                </svg>
            </button>
            <button onclick="endCall()" style="
                width: 70px;
                height: 70px;
                border-radius: 50%;
                background: #EF4444;
                border: none;
                color: white;
                font-size: 28px;
                cursor: pointer;
                box-shadow: 0 4px 20px rgba(239, 68, 68, 0.4);
            "><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></button>
            <button onclick="toggleSpeaker()" id="speakerBtn" style="
                width: 60px;
                height: 60px;
                border-radius: 50%;
                background: rgba(255, 255, 255, 0.2);
                border: none;
                color: white;
                font-size: 24px;
                cursor: pointer;
                transition: all 0.3s ease;
            "><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg></button>
        </div>
    `;
    document.body.appendChild(callScreen);
    setTimeout(() => {
        document.getElementById('callStatus').textContent = 'Connected';
        startCallTimer();
    }, 2000);
}
function startVideoCall() {
    showNotification(getTranslation('chat.videoCallComingSoon') || 'Video call feature coming soon!', 'info');
}
let callSeconds = 0;
let callInterval;
function startCallTimer() {
    callInterval = setInterval(() => {
        callSeconds++;
        const minutes = Math.floor(callSeconds / 60);
        const seconds = callSeconds % 60;
        const timerEl = document.getElementById('callTimer');
        if (timerEl) {
            timerEl.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        }
    }, 1000);
}
function endCall() {
    clearInterval(callInterval);
    callSeconds = 0;
    const callScreen = document.getElementById('callScreen');
    if (callScreen) {
        callScreen.style.animation = 'fadeOut 0.3s ease';
        setTimeout(() => callScreen.remove(), 300);
    }
}
let isCallMuted = false;
function toggleMute() {
    isCallMuted = !isCallMuted;
    const btn = document.getElementById('muteBtn');
    if (btn) {
        if (isCallMuted) {
            btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
        } else {
            btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
        }
        btn.style.background = isCallMuted ? 'rgba(239, 68, 68, 0.3)' : 'rgba(255, 255, 255, 0.2)';
    }
}
let speakerOn = false;
function toggleSpeaker() {
    speakerOn = !speakerOn;
    const btn = document.getElementById('speakerBtn');
    if (btn) {
        btn.innerHTML = speakerOn ? '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>' : '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
        btn.style.background = speakerOn ? 'rgba(16, 185, 129, 0.3)' : 'rgba(255, 255, 255, 0.2)';
    }
}
window.addEventListener('load', async () => {
    if (sendBtn && messageInput) {
        if (messageInput.value.trim().length === 0) {
            sendBtn.style.background = 'linear-gradient(135deg, #64748B, #475569)';
            sendBtn.querySelector('.send-icon').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
        }
    }
    if (window.chatSupabase && window.chatSupabase.initChat) {
        await window.chatSupabase.initChat();
    } else {
        messageArea.scrollTop = messageArea.scrollHeight;
    }
});
function openImageViewer(imageUrl) {
    const modal = document.getElementById('imageViewerModal');
    const img = document.getElementById('imageViewerImg');
    img.src = imageUrl;
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}
function closeImageViewer() {
    const modal = document.getElementById('imageViewerModal');
    modal.style.display = 'none';
    document.body.style.overflow = 'auto';
}
document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
        closeImageViewer();
    }
});
const moreOptionsBtn = document.getElementById('moreOptionsBtn');
const moreOptionsMenu = document.getElementById('moreOptionsMenu');
if (moreOptionsBtn && moreOptionsMenu) {
    moreOptionsBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        moreOptionsMenu.classList.toggle('active');
    });
    document.addEventListener('click', function (e) {
        if (!moreOptionsMenu.contains(e.target) && e.target !== moreOptionsBtn) {
            moreOptionsMenu.classList.remove('active');
        }
    });
}
function viewProfile() {
    moreOptionsMenu.classList.remove('active');
    if (window.chatSupabase && window.chatSupabase.getOtherUser) {
        const otherUser = window.chatSupabase.getOtherUser();
        if (!otherUser) return;
        openProfilePanel(otherUser);
    }
}
function openProfilePanel(user) {
    const panel = document.createElement('div');
    panel.id = 'profilePanel';
    panel.style.cssText = `
        position: fixed;
        top: 0;
        right: 0;
        width: 400px;
        height: 100%;
        background: rgba(255, 255, 255, 0.98);
        backdrop-filter: blur(20px);
        box-shadow: -4px 0 20px rgba(0, 0, 0, 0.1);
        z-index: 10001;
        overflow-y: auto;
        animation: slideInRight 0.3s ease;
    `;
    const initials = user.full_name
        ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
        : 'U';
    const avatarUrl = user.profile_picture_url ||
        `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 200 200'%3E%3Ccircle cx='100' cy='100' r='100' fill='%233B82F6'/%3E%3Ctext x='100' y='130' font-size='80' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
    panel.innerHTML = `
        <div style="padding: 20px;">
            <button onclick="closeProfilePanel()" style="
                background: rgba(0, 0, 0, 0.1);
                border: none;
                width: 40px;
                height: 40px;
                border-radius: 50%;
                cursor: pointer;
                font-size: 20px;
                margin-bottom: 20px;
            ">✕</button>
            <div style="text-align: center; margin-bottom: 30px;">
                <img src="${avatarUrl}" alt="Profile" style="
                    width: 200px;
                    height: 200px;
                    border-radius: 50%;
                    object-fit: cover;
                    margin-bottom: 16px;
                    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
                ">
                <h2 style="margin: 0 0 8px 0; font-size: 24px; color: #1E293B;">
                    ${user.full_name || 'User'}
                </h2>
                <p style="margin: 0; color: #64748B; font-size: 14px;">
                    @${user.username || 'username'}
                </p>
            </div>
            <div style="background: rgba(16, 185, 129, 0.1); padding: 16px; border-radius: 12px; margin-bottom: 20px;">
                <div style="font-size: 12px; color: #64748B; margin-bottom: 4px;">About</div>
                <div style="color: #1E293B;">${user.bio || 'No bio available'}</div>
            </div>
            <div style="background: rgba(0, 0, 0, 0.05); padding: 16px; border-radius: 12px; margin-bottom: 12px;">
                <div style="font-size: 12px; color: #64748B; margin-bottom: 4px;">Phone</div>
                <div style="color: #1E293B;">${user.phone || 'Not available'}</div>
            </div>
            <div style="margin-top: 30px;">
                <button onclick="viewSharedMedia()" style="
                    width: 100%;
                    padding: 16px;
                    background: rgba(16, 185, 129, 0.1);
                    border: none;
                    border-radius: 12px;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-bottom: 12px;
                    font-size: 14px;
                    color: #1E293B;
                    font-weight: 500;
                ">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <span style="font-size: 20px;">📁</span>
                        Media, links and docs
                    </div>
                    <span id="mediaCount" style="color: #64748B; font-size: 12px;">Loading...</span>
                </button>
                <button onclick="viewPinnedMessages()" style="
                    width: 100%;
                    padding: 16px;
                    background: rgba(16, 185, 129, 0.1);
                    border: none;
                    border-radius: 12px;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-bottom: 12px;
                    font-size: 14px;
                    color: #1E293B;
                    font-weight: 500;
                ">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <svg class="menu-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 9h6l-1 7h-4l-1-7z"/><path d="M12 2v7"/><path d="M8 4l8 0"/></svg>
                        Pinned messages
                    </div>
                    <span id="pinnedCount" style="color: #64748B; font-size: 12px;">Loading...</span>
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(panel);
    loadMediaCount();
}
function closeProfilePanel() {
    const panel = document.getElementById('profilePanel');
    if (panel) {
        panel.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => panel.remove(), 300);
    }
}
async function viewSharedMedia() {
    if (window.chatSupabase && window.chatSupabase.getSharedMedia) {
        const media = await window.chatSupabase.getSharedMedia();
        if (!media || media.length === 0) {
            alert(getTranslation('chat.noSharedMediaYet') || 'No shared media yet');
            return;
        }
        const modal = document.createElement('div');
        modal.id = 'mediaViewerModal';
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.9);
            z-index: 10002;
            display: flex;
            flex-direction: column;
            padding: 20px;
        `;
        modal.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                <h2 style="color: white; margin: 0;">Shared Media (${media.length})</h2>
                <button onclick="closeMediaViewer()" style="
                    background: rgba(255, 255, 255, 0.2);
                    border: none;
                    color: white;
                    font-size: 24px;
                    width: 40px;
                    height: 40px;
                    border-radius: 50%;
                    cursor: pointer;
                ">✕</button>
            </div>
            <div style="
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
                gap: 12px;
                overflow-y: auto;
                flex: 1;
            " id="mediaGrid"></div>
        `;
        document.body.appendChild(modal);
        const grid = document.getElementById('mediaGrid');
        media.forEach(msg => {
            const item = document.createElement('div');
            item.style.cssText = `
                position: relative;
                aspect-ratio: 1;
                border-radius: 8px;
                overflow: hidden;
                cursor: pointer;
            `;
            item.innerHTML = `
                <img src="${msg.media_url}" alt="Media" style="
                    width: 100%;
                    height: 100%;
                    object-fit: cover;
                " onclick="openImageViewer('${msg.media_url}')">
                <div style="
                    position: absolute;
                    bottom: 4px;
                    right: 4px;
                    background: rgba(0, 0, 0, 0.6);
                    color: white;
                    padding: 4px 8px;
                    border-radius: 4px;
                    font-size: 10px;
                ">${new Date(msg.created_at).toLocaleDateString()}</div>
            `;
            grid.appendChild(item);
        });
    }
}
function closeMediaViewer() {
    const modal = document.getElementById('mediaViewerModal');
    if (modal) modal.remove();
}
async function loadMediaCount() {
    if (window.chatSupabase && window.chatSupabase.getSharedMedia) {
        const media = await window.chatSupabase.getSharedMedia();
        const countEl = document.getElementById('mediaCount');
        if (countEl) {
            countEl.textContent = media && media.length > 0 ? `${media.length} items` : '0 items';
        }
    }
    if (window.chatSupabase && window.chatSupabase.getPinnedMessages) {
        const pinned = await window.chatSupabase.getPinnedMessages();
        const countEl = document.getElementById('pinnedCount');
        if (countEl) {
            countEl.textContent = pinned && pinned.length > 0 ? `${pinned.length} messages` : '0 messages';
        }
    }
}
async function viewPinnedMessages() {
    if (window.chatSupabase && window.chatSupabase.getPinnedMessages) {
        const pinned = await window.chatSupabase.getPinnedMessages();
        if (!pinned || pinned.length === 0) {
            alert(getTranslation('chat.noPinnedMessagesYet') || 'No pinned messages yet');
            return;
        }
        const modal = document.createElement('div');
        modal.id = 'pinnedMessagesModal';
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.9);
            z-index: 10002;
            display: flex;
            flex-direction: column;
            padding: 20px;
        `;
        modal.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                <h2 style="color: white; margin: 0;">Pinned Messages (${pinned.length})</h2>
                <button onclick="closePinnedViewer()" style="
                    background: rgba(255, 255, 255, 0.2);
                    border: none;
                    color: white;
                    font-size: 24px;
                    width: 40px;
                    height: 40px;
                    border-radius: 50%;
                    cursor: pointer;
                ">✕</button>
            </div>
            <div style="
                flex: 1;
                overflow-y: auto;
                background: rgba(255, 255, 255, 0.05);
                border-radius: 12px;
                padding: 20px;
            " id="pinnedList"></div>
        `;
        document.body.appendChild(modal);
        const list = document.getElementById('pinnedList');
        pinned.forEach(msg => {
            const item = document.createElement('div');
            item.style.cssText = `
                background: rgba(255, 255, 255, 0.1);
                padding: 16px;
                border-radius: 12px;
                margin-bottom: 12px;
                color: white;
            `;
            const date = new Date(msg.created_at).toLocaleString();
            item.innerHTML = `
                <div style="font-size: 12px; color: rgba(255, 255, 255, 0.6); margin-bottom: 8px;">${date}</div>
                <div style="font-size: 14px;">${msg.content || '📷 Media'}</div>
                <button onclick="unpinMessage('${msg.id}')" style="
                    margin-top: 8px;
                    padding: 6px 12px;
                    background: rgba(239, 68, 68, 0.3);
                    border: none;
                    color: white;
                    border-radius: 6px;
                    cursor: pointer;
                    font-size: 12px;
                ">Unpin</button>
            `;
            list.appendChild(item);
        });
    }
}
function closePinnedViewer() {
    const modal = document.getElementById('pinnedMessagesModal');
    if (modal) modal.remove();
}
async function unpinMessage(messageId) {
    if (window.chatSupabase && window.chatSupabase.togglePin) {
        await window.chatSupabase.togglePin(messageId);
        closePinnedViewer();
        showNotification(getTranslation('chat.messageUnpinned') || 'Message unpinned');
        if (window.chatSupabase.reloadMessages) {
            await window.chatSupabase.reloadMessages();
        }
    }
}
let searchMode = false;
function searchInChat() {
    moreOptionsMenu.classList.remove('active');
    if (searchMode) return;
    searchMode = true;
    const searchBar = document.createElement('div');
    searchBar.id = 'chatSearchBar';
    searchBar.style.cssText = `
        position: absolute;
        top: 70px;
        left: 0;
        right: 0;
        background: rgba(255, 255, 255, 0.95);
        backdrop-filter: blur(20px);
        padding: 12px 20px;
        display: flex;
        gap: 12px;
        align-items: center;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        z-index: 99;
    `;
    searchBar.innerHTML = `
        <input type="text" id="chatSearchInput" placeholder="Search messages..." style="
            flex: 1;
            padding: 10px 16px;
            border: 2px solid rgba(16, 185, 129, 0.3);
            border-radius: 12px;
            font-size: 14px;
            outline: none;
        ">
        <button onclick="closeSearch()" style="
            padding: 10px 20px;
            background: linear-gradient(135deg, #EF4444, #DC2626);
            color: white;
            border: none;
            border-radius: 12px;
            cursor: pointer;
            font-weight: 600;
        ">Close</button>
    `;
    document.querySelector('.chat-container').insertBefore(searchBar, document.querySelector('.message-area'));
    const searchInput = document.getElementById('chatSearchInput');
    searchInput.focus();
    searchInput.addEventListener('input', function () {
        const query = this.value.toLowerCase();
        const messages = document.querySelectorAll('.message');
        messages.forEach(msg => {
            const text = msg.textContent.toLowerCase();
            if (query && text.includes(query)) {
                msg.style.background = 'rgba(16, 185, 129, 0.2)';
                msg.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else {
                msg.style.background = '';
            }
        });
    });
}
function closeSearch() {
    const searchBar = document.getElementById('chatSearchBar');
    if (searchBar) searchBar.remove();
    searchMode = false;
    document.querySelectorAll('.message').forEach(msg => {
        msg.style.background = '';
    });
}
let isNotificationsMuted = false;
function muteNotifications() {
    moreOptionsMenu.classList.remove('active');
    isNotificationsMuted = !isNotificationsMuted;
    if (isNotificationsMuted) {
        const urlParams = new URLSearchParams(window.location.search);
        const friendId = urlParams.get('friend');
        localStorage.setItem(`muted_${friendId}`, 'true');
        showNotification(getTranslation('chat.notificationsMuted') || '🔕 Notifications muted for this chat');
    } else {
        const urlParams = new URLSearchParams(window.location.search);
        const friendId = urlParams.get('friend');
        localStorage.removeItem(`muted_${friendId}`);
        showNotification(getTranslation('chat.notificationsEnabled') || '🔔 Notifications enabled for this chat');
    }
}
function showNotification(message) {
    const notif = document.createElement('div');
    notif.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #10B981, #059669);
        color: white;
        padding: 16px 24px;
        border-radius: 12px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
        z-index: 10000;
        animation: slideIn 0.3s ease;
    `;
    notif.textContent = message;
    document.body.appendChild(notif);
    setTimeout(() => {
        notif.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notif.remove(), 300);
    }, 3000);
}
async function clearChat() {
    moreOptionsMenu.classList.remove('active');
    const confirmed = confirm('Are you sure you want to clear all messages in this chat? This cannot be undone.');
    if (!confirmed) return;
    if (window.chatSupabase && window.chatSupabase.clearConversation) {
        const success = await window.chatSupabase.clearConversation();
        if (success) {
            document.getElementById('messageArea').innerHTML = `
                <div class="date-divider">Today</div>
                <div style="text-align: center; padding: 40px; color: #64748B;">
                    Chat cleared. Start a new conversation! <svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 12l2 2 4-4"/><path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9c2.12 0 4.07.74 5.61 1.98"/></svg>
                </div>
            `;
            showNotification(getTranslation('chat.chatClearedSuccessfully') || 'Chat cleared successfully');
        } else {
            alert(getTranslation('chat.failedToClearChat') || 'Failed to clear chat');
        }
    }
}
async function blockUser() {
    moreOptionsMenu.classList.remove('active');
    const confirmModal = document.createElement('div');
    confirmModal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        z-index: 10003;
        display: flex;
        align-items: center;
        justify-content: center;
    `;
    confirmModal.innerHTML = `
        <div style="
            background: white;
            border-radius: 16px;
            padding: 24px;
            max-width: 400px;
            width: 90%;
            text-align: center;
        ">
            <div style="font-size: 48px; margin-bottom: 16px;"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg></div>
            <h3 style="margin: 0 0 8px 0; font-size: 20px; color: #1E293B;">Block this user?</h3>
            <p style="margin: 0 0 24px 0; color: #64748B; font-size: 14px;">You will no longer receive messages from them.</p>
            <div style="display: flex; gap: 12px;">
                <button onclick="this.closest('div').parentElement.remove()" style="
                    flex: 1;
                    padding: 12px;
                    background: rgba(0, 0, 0, 0.05);
                    border: none;
                    border-radius: 8px;
                    cursor: pointer;
                    font-weight: 600;
                    color: #64748B;
                ">Cancel</button>
                <button id="confirmBlock" style="
                    flex: 1;
                    padding: 12px;
                    background: linear-gradient(135deg, #EF4444, #DC2626);
                    border: none;
                    border-radius: 8px;
                    cursor: pointer;
                    font-weight: 600;
                    color: white;
                ">Block</button>
            </div>
        </div>
    `;
    document.body.appendChild(confirmModal);
    document.getElementById('confirmBlock').onclick = async () => {
        confirmModal.remove();
        if (window.chatSupabase && window.chatSupabase.blockUser) {
            const success = await window.chatSupabase.blockUser();
            if (success) {
                showNotification(getTranslation('chat.userBlockedSuccessfully') || 'User blocked successfully');
                setTimeout(() => {
                    navigateWithAnimation('dashboard.html');
                }, 1500);
            } else {
                showNotification(getTranslation('chat.failedToBlockUser') || 'Failed to block user');
            }
        }
    };
}
function showMessageMenu(event, messageId, isSent) {
    event.preventDefault();
    event.stopPropagation();
    const existingMenu = document.getElementById('messageMenu');
    if (existingMenu) existingMenu.remove();
    const menu = document.createElement('div');
    menu.id = 'messageMenu';
    menu.style.cssText = `
        position: fixed;
        left: ${event.clientX}px;
        top: ${event.clientY}px;
        background: white;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        padding: 8px;
        z-index: 10000;
    `;
    menu.innerHTML = `
        <button onclick="togglePinMessage('${messageId}')" style="
            width: 100%;
            padding: 12px 16px;
            background: none;
            border: none;
            text-align: left;
            cursor: pointer;
            border-radius: 4px;
            display: flex;
            align-items: center;
            gap: 8px;
        " onmouseover="this.style.background='#f1f5f9'" onmouseout="this.style.background='none'">
            <svg class="menu-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 9h6l-1 7h-4l-1-7z"/><path d="M12 2v7"/><path d="M8 4l8 0"/></svg>
            <span>Pin Message</span>
        </button>
    `;
    document.body.appendChild(menu);
    setTimeout(() => {
        document.addEventListener('click', function closeMenu() {
            menu.remove();
            document.removeEventListener('click', closeMenu);
        });
    }, 100);
}
async function togglePinMessage(messageId) {
    if (window.chatSupabase && window.chatSupabase.togglePin) {
        const success = await window.chatSupabase.togglePin(messageId);
        if (success) {
            showNotification(getTranslation('chat.messagePinned') || 'Message pinned');
            if (window.chatSupabase.reloadMessages) {
                await window.chatSupabase.reloadMessages();
            }
        }
    }
}
function showReactionPicker(event, messageId) {
    if (event.button === 2) return;
    event.stopPropagation();
    const existingPicker = document.getElementById('reactionPicker');
    if (existingPicker) existingPicker.remove();
    const picker = document.createElement('div');
    picker.id = 'reactionPicker';
    const rect = event.currentTarget.getBoundingClientRect();
    picker.style.cssText = `
        position: fixed;
        left: ${rect.left}px;
        top: ${rect.top - 50}px;
        background: white;
        border-radius: 24px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        padding: 8px 12px;
        display: flex;
        gap: 8px;
        z-index: 10000;
    `;
    const reactions = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
    reactions.forEach(emoji => {
        const btn = document.createElement('button');
        btn.textContent = emoji;
        btn.style.cssText = `
            background: none;
            border: none;
            font-size: 24px;
            cursor: pointer;
            padding: 4px;
            border-radius: 50%;
            transition: transform 0.2s;
        `;
        btn.onmouseover = () => btn.style.transform = 'scale(1.3)';
        btn.onmouseout = () => btn.style.transform = 'scale(1)';
        btn.onclick = () => addReaction(messageId, emoji);
        picker.appendChild(btn);
    });
    document.body.appendChild(picker);
    setTimeout(() => {
        document.addEventListener('click', function closePicker() {
            picker.remove();
            document.removeEventListener('click', closePicker);
        });
    }, 100);
}
async function addReaction(messageId, emoji) {
    if (window.chatSupabase && window.chatSupabase.addReaction) {
        await window.chatSupabase.addReaction(messageId, emoji);
    }
}
const voiceCallBtn = document.getElementById('voiceCallBtn');
const videoCallBtn = document.getElementById('videoCallBtn');
const callInterface = document.getElementById('callInterface');
const hangupBtn = document.getElementById('hangupBtn');
const muteBtn = document.getElementById('muteBtn');
const speakerBtn = document.getElementById('speakerBtn');
const callStatus = document.getElementById('callStatus');
const callTimer = document.getElementById('callTimer');
const callName = document.getElementById('callName');
const callAvatar = document.getElementById('callAvatar');
const incomingCallWidget = document.getElementById('incomingCallWidget');
const answerCallBtn = document.getElementById('answerCallBtn');
const declineCallBtn = document.getElementById('declineCallBtn');
let currentVoiceCall = null;
let callStartTime = null;
let callTimerInterval = null;
let isVoiceMuted = false;
let isSpeakerOn = false;
let incomingCallId = null;
if (voiceCallBtn) {
    voiceCallBtn.addEventListener('click', startVoiceCall);
}
if (videoCallBtn) {
    videoCallBtn.addEventListener('click', () => {
        showNotification(getTranslation('chat.videoCallsComingSoon') || 'Video calls coming soon! <svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>');
    });
}
async function startVoiceCall() {
    try {
        console.log('📞 Starting voice call...');
        if (!window.chatSupabase || !window.chatSupabase.currentUser() || !window.chatSupabase.getOtherUser()) {
            console.log('❌ Chat not ready');
            showNotification(getTranslation('chat.pleaseWaitForChatToLoad') || 'Please wait for chat to load');
            return;
        }
        const currentUser = window.chatSupabase.currentUser();
        const otherUser = window.chatSupabase.getOtherUser();
        console.log('👤 Calling from:', currentUser.id);
        console.log('👤 Calling to:', otherUser.id);
        updateCallUI(otherUser);
        callInterface.style.display = 'flex';
        callStatus.textContent = 'Calling...';
        currentVoiceCall = new VoiceCall(window.supabaseClient, currentUser, otherUser);
        window.onCallAccepted = () => {
            callStatus.textContent = 'Connected';
            callTimer.style.display = 'block';
            startCallTimer();
        };
        window.onCallRejected = () => {
            showNotification(getTranslation('chat.callWasRejected') || 'Call was rejected');
            endCall();
        };
        window.onCallEnded = () => {
            endCall();
        };
        window.onCallConnected = () => {
            callStatus.textContent = 'Connected';
            if (!callTimerInterval) {
                callTimer.style.display = 'block';
                startCallTimer();
            }
        };
        await currentVoiceCall.startCall();
    } catch (error) {
        console.error('Error starting call:', error);
        showNotification(getTranslation('chat.failedToStartCall') || 'Failed to start call. Please check microphone permissions.');
        endCall();
    }
}
function updateCallUI(user) {
    const initials = user.full_name
        ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
        : 'U';
    const avatarUrl = user.profile_picture_url ||
        `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Ccircle cx='60' cy='60' r='60' fill='%233B82F6'/%3E%3Ctext x='60' y='80' font-size='48' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
    callName.textContent = user.full_name || user.username || 'User';
    callAvatar.src = avatarUrl;
}
function startCallTimer() {
    callStartTime = Date.now();
    callTimerInterval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - callStartTime) / 1000);
        const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
        const seconds = (elapsed % 60).toString().padStart(2, '0');
        callTimer.textContent = `${minutes}:${seconds}`;
    }, 1000);
}
async function endCall() {
    if (currentVoiceCall) {
        await currentVoiceCall.endCall();
        currentVoiceCall = null;
    }
    if (callTimerInterval) {
        clearInterval(callTimerInterval);
        callTimerInterval = null;
    }
    callStartTime = null;
    isVoiceMuted = false;
    isSpeakerOn = false;
    callStatus.textContent = 'Calling...';
    callTimer.style.display = 'none';
    callTimer.textContent = '00:00';
    muteBtn.classList.remove('muted');
    muteBtn.querySelector('.control-icon').innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
    speakerBtn.classList.remove('speaker-on');
    speakerBtn.querySelector('.control-icon').innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
    callInterface.style.display = 'none';
}
if (hangupBtn) {
    hangupBtn.addEventListener('click', endCall);
}
if (muteBtn) {
    muteBtn.addEventListener('click', () => {
        if (currentVoiceCall) {
            isVoiceMuted = currentVoiceCall.toggleMute();
            if (isVoiceMuted) {
                muteBtn.classList.add('muted');
                muteBtn.querySelector('.control-icon').innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
            } else {
                muteBtn.classList.remove('muted');
                muteBtn.querySelector('.control-icon').innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
            }
        }
    });
}
if (speakerBtn) {
    speakerBtn.addEventListener('click', () => {
        isSpeakerOn = !isSpeakerOn;
        const remoteAudio = document.getElementById('remoteAudio');
        if (remoteAudio) {
            remoteAudio.volume = isSpeakerOn ? 1.0 : 0.7;
        }
        if (isSpeakerOn) {
            speakerBtn.classList.add('speaker-on');
            speakerBtn.querySelector('.control-icon').innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
        } else {
            speakerBtn.classList.remove('speaker-on');
            speakerBtn.querySelector('.control-icon').innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
        }
    });
}
if (answerCallBtn) {
    answerCallBtn.addEventListener('click', async () => {
        try {
            incomingCallWidget.style.display = 'none';
            const currentUser = window.chatSupabase.currentUser();
            const otherUser = window.chatSupabase.getOtherUser();
            updateCallUI(otherUser);
            callInterface.style.display = 'flex';
            callStatus.textContent = 'Connecting...';
            currentVoiceCall = new VoiceCall(window.supabaseClient, currentUser, otherUser);
            window.onCallConnected = () => {
                callStatus.textContent = 'Connected';
                callTimer.style.display = 'block';
                startCallTimer();
            };
            window.onCallEnded = () => {
                endCall();
            };
            await currentVoiceCall.answerCall(incomingCallId);
            callStatus.textContent = 'Connected';
            callTimer.style.display = 'block';
            startCallTimer();
        } catch (error) {
            console.error('Error accepting call:', error);
            showNotification('Failed to accept call');
            endCall();
        }
    });
}
if (declineCallBtn) {
    declineCallBtn.addEventListener('click', async () => {
        incomingCallWidget.style.display = 'none';
        if (incomingCallId) {
            const currentUser = window.chatSupabase.currentUser();
            const otherUser = window.chatSupabase.getOtherUser();
            const tempCall = new VoiceCall(window.supabaseClient, currentUser, otherUser);
            tempCall.callId = incomingCallId;
            await tempCall.rejectCall();
        }
    });
}
async function listenForIncomingCalls() {
    if (!window.supabaseClient || !window.chatSupabase) return;
    const currentUser = window.chatSupabase.currentUser();
    if (!currentUser) return;
    window.supabaseClient
        .channel('incoming-calls')
        .on('postgres_changes', {
            event: 'INSERT',
            schema: 'public',
            table: 'calls',
            filter: `receiver_id=eq.${currentUser.id}`
        }, async (payload) => {
            const call = payload.new;
            if (call.status === 'ringing') {
                const { data: caller } = await window.supabaseClient
                    .from('profiles')
                    .select('*')
                    .eq('id', call.caller_id)
                    .single();
                if (caller) {
                    incomingCallId = call.id;
                    showIncomingCall(caller);
                }
            }
        })
        .subscribe();
}
function showIncomingCall(caller) {
    const initials = caller.full_name
        ? caller.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
        : 'U';
    const avatarUrl = caller.profile_picture_url ||
        `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140' viewBox='0 0 140 140'%3E%3Ccircle cx='70' cy='70' r='70' fill='%233B82F6'/%3E%3Ctext x='70' y='92' font-size='56' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
    document.getElementById('incomingCallAvatarLarge').src = avatarUrl;
    document.getElementById('incomingCallNameLarge').textContent = caller.full_name || caller.username || 'Unknown';
    incomingCallWidget.style.display = 'flex';
}
function showNotification(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(0, 0, 0, 0.8);
        color: white;
        padding: 12px 24px;
        border-radius: 12px;
        font-size: 14px;
        z-index: 30000;
        animation: slideDown 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    setTimeout(() => {
        notification.style.animation = 'fadeOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 2000);
}
if (window.chatSupabase) {
    setTimeout(listenForIncomingCalls, 2000);
}
window.addEventListener('load', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const shouldAnswerCall = urlParams.get('answer_call');
    if (shouldAnswerCall === 'true') {
        const callId = sessionStorage.getItem('incomingCallId');
        const callerId = sessionStorage.getItem('incomingCallerId');
        if (callId && callerId) {
            sessionStorage.removeItem('incomingCallId');
            sessionStorage.removeItem('incomingCallerId');
            setTimeout(async () => {
                if (window.chatSupabase && window.chatSupabase.currentUser()) {
                    const currentUser = window.chatSupabase.currentUser();
                    const otherUser = window.chatSupabase.getOtherUser();
                    if (otherUser) {
                        updateCallUI(otherUser);
                        callInterface.style.display = 'flex';
                        callStatus.textContent = 'Connecting...';
                        currentVoiceCall = new VoiceCall(window.supabaseClient, currentUser, otherUser);
                        window.onCallConnected = () => {
                            callStatus.textContent = 'Connected';
                            callTimer.style.display = 'block';
                            startCallTimer();
                        };
                        window.onCallEnded = () => {
                            endCall();
                        };
                        try {
                            await currentVoiceCall.answerCall(callId);
                            callStatus.textContent = 'Connected';
                            callTimer.style.display = 'block';
                            startCallTimer();
                        } catch (error) {
                            console.error('Error auto-answering call:', error);
                            showNotification('Failed to answer call');
                            endCall();
                        }
                    }
                }
            }, 2000);
        }
    }
});
function viewHeaderStory() {
    const storyCircle = document.getElementById('headerStoryCircle');
    if (!storyCircle.hasAttribute('data-has-story')) {
        showNotification(getTranslation('chat.noStoryAvailable') || 'No story available');
        return;
    }
    if (!window.friendStories || window.friendStories.length === 0) {
        showNotification(getTranslation('chat.storyNotFound') || 'Story not found');
        return;
    }
    const friendName = document.getElementById('headerName').textContent;
    const friendAvatar = document.getElementById('headerAvatar').src;
    const viewer = document.createElement('div');
    viewer.id = 'friendStoryViewer';
    viewer.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.95);
        z-index: 30000;
        display: flex;
        align-items: center;
        justify-content: center;
    `;
    viewer.innerHTML = `
        <div class="story-viewer-content">
            <div class="story-progress-bars" id="friendStoryProgressBars"></div>
            <div class="story-viewer-header">
                <img src="${friendAvatar}" alt="Avatar" class="story-viewer-avatar">
                <div class="story-viewer-info">
                    <div class="story-viewer-name">${friendName}</div>
                    <div class="story-viewer-time" id="friendStoryTime"></div>
                </div>
                <div style="display: flex; gap: 8px; align-items: center;">
                    <button onclick="toggleChatStoryMute()" style="width: 32px; height: 32px; background: transparent; border: none; color: white; font-size: 20px; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                        <span id="chatMuteIcon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg></span>
                    </button>
                    <button style="width: 32px; height: 32px; background: transparent; border: none; color: white; font-size: 20px; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                        ⋯
                    </button>
                    <button class="story-viewer-close" onclick="closeFriendStoryViewer()">✕</button>
                </div>
            </div>
            <img id="friendStoryImage" src="" alt="Story" class="story-viewer-image">
            <!-- Story Actions -->
            <div style="position: absolute; bottom: 16px; left: 16px; right: 16px; display: flex; gap: 8px; z-index: 10003;">
                <input type="text" id="chatStoryReplyInput" placeholder="Répondre à ${friendName}..." style="flex: 1; padding: 12px 16px; background: transparent; border: 2px solid rgba(255, 255, 255, 0.8); border-radius: 24px; color: white; font-size: 14px; outline: none;" onkeypress="if(event.key === 'Enter') sendChatStoryReply()" onfocus="pauseChatStory()" onblur="resumeChatStory()">
                <button id="likeStoryBtn" onclick="toggleStoryLike()" style="width: 44px; height: 44px; background: transparent; border: 2px solid rgba(255, 255, 255, 0.8); border-radius: 50%; color: white; font-size: 20px; cursor: pointer; transition: all 0.3s ease; display: flex; align-items: center; justify-content: center;">
                    <span id="likeIcon">🤍</span>
                </button>
                <button onclick="sendChatStoryReply()" style="width: 44px; height: 44px; background: transparent; border: 2px solid rgba(255, 255, 255, 0.8); border-radius: 50%; color: white; font-size: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                    ➤
                </button>
            </div>
            <!-- Like Count -->
            <div id="likeCount" style="position: absolute; bottom: 70px; left: 16px; padding: 6px 10px; background: rgba(0, 0, 0, 0.7); backdrop-filter: blur(10px); border-radius: 12px; color: white; font-size: 12px; font-weight: 600; z-index: 10003; display: none;">
                <svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                <span id="likeCountText">0</span>
            </div>
        </div>
    `;
    document.body.appendChild(viewer);
    const progressBars = document.getElementById('friendStoryProgressBars');
    window.friendStories.forEach(() => {
        const bar = document.createElement('div');
        bar.className = 'story-progress-bar';
        bar.innerHTML = '<div class="story-progress-fill"></div>';
        progressBars.appendChild(bar);
    });
    window.currentFriendStoryIndex = 0;
    showFriendStoryAtIndex(0);
    viewer.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        if (e.target.closest('input')) return;
        if (e.target.closest('.story-music-badge')) return;
        const rect = viewer.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const halfWidth = rect.width / 2;
        if (clickX < halfWidth) {
            showFriendStoryAtIndex(window.currentFriendStoryIndex - 1);
        } else {
            showFriendStoryAtIndex(window.currentFriendStoryIndex + 1);
        }
    });
}
function showFriendStoryAtIndex(index) {
    if (index < 0 || index >= window.friendStories.length) {
        closeFriendStoryViewer();
        return;
    }
    window.currentFriendStoryIndex = index;
    const story = window.friendStories[index];
    document.getElementById('friendStoryImage').src = story.media_url;
    document.getElementById('friendStoryTime').textContent = getStoryTimeAgo(story.created_at);
    checkStoryLiked(story.id);
    const progressBars = document.querySelectorAll('#friendStoryProgressBars > div > div');
    progressBars.forEach((bar, i) => {
        if (i < index) {
            bar.style.width = '100%';
        } else if (i === index) {
            bar.style.width = '0%';
            bar.style.transition = 'width 5s linear';
            setTimeout(() => bar.style.width = '100%', 10);
        } else {
            bar.style.width = '0%';
        }
    });
    if (window.chatStoryTimer) {
        clearTimeout(window.chatStoryTimer);
    }
    if (!window.isChatStoryTyping) {
        window.chatStoryTimer = setTimeout(() => {
            if (document.getElementById('friendStoryViewer') && !window.isChatStoryTyping) {
                showFriendStoryAtIndex(index + 1);
            }
        }, 5000);
    }
}
function closeFriendStoryViewer() {
    const viewer = document.getElementById('friendStoryViewer');
    if (viewer) {
        if (window.chatStoryTimer) {
            clearTimeout(window.chatStoryTimer);
            window.chatStoryTimer = null;
        }
        viewer.remove();
    }
}
function pauseChatStory() {
    window.isChatStoryTyping = true;
    if (window.chatStoryTimer) {
        clearTimeout(window.chatStoryTimer);
        window.chatStoryTimer = null;
    }
}
function resumeChatStory() {
    window.isChatStoryTyping = false;
    if (document.getElementById('friendStoryViewer')) {
        window.chatStoryTimer = setTimeout(() => {
            if (document.getElementById('friendStoryViewer') && !window.isChatStoryTyping) {
                showFriendStoryAtIndex(window.currentFriendStoryIndex + 1);
            }
        }, 5000);
    }
}
function getStoryTimeAgo(timestamp) {
    try {
        const now = new Date();
        const time = new Date(timestamp);
        const diff = Math.floor((now - time) / 1000);
        if (diff < 60) return 'Just now';
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
        return `${Math.floor(diff / 86400)}d ago`;
    } catch (error) {
        return 'Just now';
    }
}
async function toggleStoryLike() {
    try {
        if (!window.supabaseClient || !window.friendStories) return;
        const currentStory = window.friendStories[window.currentFriendStoryIndex];
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) return;
        const likeBtn = document.getElementById('likeStoryBtn');
        const likeIcon = document.getElementById('likeIcon');
        const isLiked = likeIcon.innerHTML.includes('fill="currentColor"');
        if (isLiked) {
            likeIcon.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
            likeBtn.style.borderColor = 'rgba(255, 255, 255, 0.8)';
        } else {
            likeIcon.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
            likeBtn.style.borderColor = '#EF4444';
            likeBtn.style.transform = 'scale(1.2)';
            setTimeout(() => likeBtn.style.transform = 'scale(1)', 200);
        }
        const { data: existingLike } = await window.supabaseClient
            .from('story_reactions')
            .select('id')
            .eq('story_id', currentStory.id)
            .eq('user_id', session.user.id)
            .single();
        if (existingLike) {
            await window.supabaseClient
                .from('story_reactions')
                .delete()
                .eq('id', existingLike.id);
        } else {
            await window.supabaseClient
                .from('story_reactions')
                .insert([{
                    story_id: currentStory.id,
                    user_id: session.user.id,
                    reaction_type: 'like'
                }]);
            sendStoryReactionNotification(currentStory);
        }
        await updateStoryLikeCount(currentStory.id);
    } catch (error) {
        console.error('Error toggling like:', error);
    }
}
async function updateStoryLikeCount(storyId) {
    try {
        const { count } = await window.supabaseClient
            .from('story_reactions')
            .select('*', { count: 'exact', head: true })
            .eq('story_id', storyId);
        const likeCountDiv = document.getElementById('likeCount');
        const likeCountText = document.getElementById('likeCountText');
        if (likeCountDiv && likeCountText) {
            if (count > 0) {
                likeCountText.textContent = count;
                likeCountDiv.style.display = 'block';
            } else {
                likeCountDiv.style.display = 'none';
            }
        }
    } catch (error) {
        console.error('Error updating like count:', error);
    }
}
async function checkStoryLiked(storyId) {
    try {
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) return;
        const { data: existingLike } = await window.supabaseClient
            .from('story_reactions')
            .select('id')
            .eq('story_id', storyId)
            .eq('user_id', session.user.id)
            .single();
        const likeBtn = document.getElementById('likeStoryBtn');
        const likeIcon = document.getElementById('likeIcon');
        if (likeBtn && likeIcon) {
            if (existingLike) {
                likeIcon.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
                likeBtn.style.borderColor = '#EF4444';
            } else {
                likeIcon.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
                likeBtn.style.borderColor = 'rgba(255, 255, 255, 0.8)';
            }
        }
        await updateStoryLikeCount(storyId);
    } catch (error) {
        console.error('Error checking like:', error);
    }
}
async function sendStoryReactionNotification(story) {
    try {
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) return;
        if (story.user_id === session.user.id) return;
        const { data: myConvs } = await window.supabaseClient
            .from('conversation_participants')
            .select('conversation_id')
            .eq('user_id', session.user.id);
        if (!myConvs) return;
        let conversationId = null;
        for (const conv of myConvs) {
            const { data: participants } = await window.supabaseClient
                .from('conversation_participants')
                .select('user_id')
                .eq('conversation_id', conv.conversation_id);
            const userIds = participants.map(p => p.user_id);
            if (userIds.length === 2 && userIds.includes(story.user_id)) {
                conversationId = conv.conversation_id;
                break;
            }
        }
        if (!conversationId) return;
        await window.supabaseClient
            .from('messages')
            .insert([{
                conversation_id: conversationId,
                sender_id: session.user.id,
                content: '<svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg> Liked your story',
                message_type: 'story_reaction'
            }]);
    } catch (error) {
        console.error('Error sending reaction notification:', error);
    }
}
async function replyToStory() {
    try {
        if (!window.friendStories || window.currentFriendStoryIndex === undefined) {
            console.error('No current story');
            showNotification(getTranslation('chat.errorNoStorySelected') || 'Error: No story selected');
            return;
        }
        const currentStory = window.friendStories[window.currentFriendStoryIndex];
        console.log('Replying to story:', currentStory);
        const reply = prompt('Reply to this story:');
        if (!reply || !reply.trim()) return;
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) {
            showNotification(getTranslation('stories.pleaseLoginFirst') || 'Please login first');
            return;
        }
        console.log('Finding conversation between', session.user.id, 'and', currentStory.user_id);
        const { data: myConvs, error: convError } = await window.supabaseClient
            .from('conversation_participants')
            .select('conversation_id')
            .eq('user_id', session.user.id);
        if (convError) {
            console.error('Error fetching conversations:', convError);
            showNotification('Error finding conversation');
            return;
        }
        if (!myConvs || myConvs.length === 0) {
            showNotification('No conversations found');
            return;
        }
        let conversationId = null;
        for (const conv of myConvs) {
            const { data: participants } = await window.supabaseClient
                .from('conversation_participants')
                .select('user_id')
                .eq('conversation_id', conv.conversation_id);
            if (!participants) continue;
            const userIds = participants.map(p => p.user_id);
            if (userIds.length === 2 && userIds.includes(currentStory.user_id)) {
                conversationId = conv.conversation_id;
                break;
            }
        }
        if (!conversationId) {
            showNotification('Could not find conversation');
            return;
        }
        console.log('Sending reply to conversation:', conversationId);
        const { error: insertError } = await window.supabaseClient
            .from('messages')
            .insert([{
                conversation_id: conversationId,
                sender_id: session.user.id,
                content: `<svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20l-4-4H6.5a2.5 2.5 0 0 1 0-5"/></svg> Replied to story: "${reply}"`,
                message_type: 'story_reply'
            }]);
        if (insertError) {
            console.error('Error inserting message:', insertError);
            showNotification('Failed to send reply: ' + insertError.message);
            return;
        }
        showNotification('✅ Reply sent!');
        closeFriendStoryViewer();
    } catch (error) {
        console.error('Error replying to story:', error);
        showNotification('Failed to send reply: ' + error.message);
    }
}
function toggleChatStoryMute() {
    const muteIcon = document.getElementById('chatMuteIcon');
    if (muteIcon) {
        const isMuted = muteIcon.innerHTML.includes('line x1="23"');
        muteIcon.innerHTML = isMuted ?
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>' :
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
    }
}
function sendChatStoryReply() {
    const replyInput = document.getElementById('chatStoryReplyInput');
    const reply = replyInput?.value?.trim();
    if (!reply) return;
    replyInput.value = '';
    const messageInput = document.getElementById('messageInput');
    if (messageInput) {
        messageInput.value = `<svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20l-4-4H6.5a2.5 2.5 0 0 1 0-5"/></svg> Replied to story: "${reply}"`;
        document.getElementById('sendBtn').click();
    }
    showNotification('✅ Reply sent!');
}
function handleVoiceMessage() {
    if (!isRecordingVoice) {
        startVoiceRecording();
    } else {
        stopVoiceRecording();
    }
}
async function startVoiceRecording() {
    if (!window.VoiceMessageRecorder) {
        alert(getTranslation('chat.voiceMessageNotAvailable') || 'Voice message feature not available');
        return;
    }
    voiceRecorder = new window.VoiceMessageRecorder();
    voiceRecorder.onRecordingComplete = async (audioBlob) => {
        await sendVoiceMessage(audioBlob);
    };
    const started = await voiceRecorder.startRecording();
    if (started) {
        isRecordingVoice = true;
        sendBtn.style.background = 'linear-gradient(135deg, #EF4444, #DC2626)';
        sendBtn.querySelector('.send-icon').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="6" width="12" height="12"/></svg>';
        showRecordingIndicator();
        let seconds = 0;
        recordingTimer = setInterval(() => {
            seconds++;
            updateRecordingTimer(seconds);
        }, 1000);
    }
}
function stopVoiceRecording() {
    if (voiceRecorder && isRecordingVoice) {
        voiceRecorder.stopRecording();
        isRecordingVoice = false;
        sendBtn.style.background = 'linear-gradient(135deg, #64748B, #475569)';
        sendBtn.querySelector('.send-icon').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
        hideRecordingIndicator();
        if (recordingTimer) {
            clearInterval(recordingTimer);
            recordingTimer = null;
        }
    }
}
function cancelVoiceRecording() {
    if (voiceRecorder && isRecordingVoice) {
        voiceRecorder.cancelRecording();
        isRecordingVoice = false;
        sendBtn.style.background = 'linear-gradient(135deg, #64748B, #475569)';
        sendBtn.querySelector('.send-icon').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
        hideRecordingIndicator();
        if (recordingTimer) {
            clearInterval(recordingTimer);
            recordingTimer = null;
        }
    }
}
function showRecordingIndicator() {
    const indicator = document.createElement('div');
    indicator.id = 'voiceRecordingIndicator';
    indicator.style.cssText = `
        position: fixed;
        bottom: 100px;
        left: 50%;
        transform: translateX(-50%);
        background: linear-gradient(135deg, #EF4444, #DC2626);
        color: white;
        padding: 16px 24px;
        border-radius: 24px;
        font-weight: 600;
        z-index: 1000;
        box-shadow: 0 4px 16px rgba(239, 68, 68, 0.4);
        display: flex;
        align-items: center;
        gap: 12px;
        animation: slideUp 0.3s ease;
    `;
    indicator.innerHTML = `
        <div style="width: 12px; height: 12px; background: white; border-radius: 50%; animation: pulse 1.5s ease infinite;"></div>
        <span>Recording... <span id="recordingTime">0:00</span></span>
    `;
    document.body.appendChild(indicator);
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideUp {
            from { opacity: 0; transform: translate(-50%, 20px); }
            to { opacity: 1; transform: translate(-50%, 0); }
        }
        @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.3; }
        }
    `;
    document.head.appendChild(style);
}
function hideRecordingIndicator() {
    const indicator = document.getElementById('voiceRecordingIndicator');
    if (indicator) {
        indicator.remove();
    }
}
function updateRecordingTimer(seconds) {
    const timeEl = document.getElementById('recordingTime');
    if (timeEl) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        timeEl.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
    }
}
async function sendVoiceMessage(audioBlob) {
    try {
        console.log('📤 Sending voice message...', audioBlob);
        const duration = voiceRecorder.getDuration();
        if (window.chatSupabase && window.chatSupabase.uploadAndSendVoice) {
            console.log('✅ Using Supabase upload for voice message');
            const success = await window.chatSupabase.uploadAndSendVoice(audioBlob, duration);
            if (!success) {
                alert(getTranslation('chat.failedToSendVoiceMessage') || 'Failed to send voice message');
            }
        } else {
            console.warn('⚠️ Supabase upload not available, using base64 fallback');
            const reader = new FileReader();
            reader.readAsDataURL(audioBlob);
            reader.onloadend = async () => {
                const base64Audio = reader.result;
                if (window.chatSupabase && window.chatSupabase.sendMessage) {
                    const message = await window.chatSupabase.sendMessage(
                        `Voice message (${duration}s)`,
                        base64Audio,
                        'voice'
                    );
                    if (message) {
                        window.chatSupabase.appendMessageToUI(message, true);
                    }
                }
            };
        }
    } catch (error) {
        console.error('Error sending voice message:', error);
        alert(getTranslation('chat.failedToSendVoiceMessage') || 'Failed to send voice message');
    }
}
let currentAudio = null;
let currentAudioId = null;
window.playVoiceMessage = function (messageId, audioUrl) {
    const btn = document.getElementById(`voiceBtn-${messageId}`);
    const progress = document.getElementById(`voiceProgress-${messageId}`);
    const timeDisplay = document.getElementById(`voiceTime-${messageId}`);
    if (currentAudio && currentAudioId === messageId) {
        if (!currentAudio.paused) {
            currentAudio.pause();
            btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M8 5v14l11-7z"/></svg>';
            return;
        } else {
            currentAudio.play();
            btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/></svg>';
            return;
        }
    }
    if (currentAudio) {
        currentAudio.pause();
        const oldBtn = document.getElementById(`voiceBtn-${currentAudioId}`);
        if (oldBtn) oldBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M8 5v14l11-7z"/></svg>';
    }
    currentAudio = new Audio(audioUrl);
    currentAudioId = messageId;
    btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/></svg>';
    currentAudio.addEventListener('timeupdate', () => {
        const percent = (currentAudio.currentTime / currentAudio.duration) * 100;
        progress.style.width = percent + '%';
        const remaining = Math.ceil(currentAudio.duration - currentAudio.currentTime);
        const mins = Math.floor(remaining / 60);
        const secs = remaining % 60;
        timeDisplay.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
    });
    currentAudio.addEventListener('ended', () => {
        btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M8 5v14l11-7z"/></svg>';
        progress.style.width = '0%';
        currentAudio = null;
        currentAudioId = null;
    });
    currentAudio.play().catch(error => {
        console.error('Error playing audio:', error);
        btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M8 5v14l11-7z"/></svg>';
        alert(getTranslation('chat.failedToPlayVoiceMessage') || 'Failed to play voice message');
    });
};
let contextMenuMessageId = null;
let contextMenuMessageElement = null;
function showMessageContextMenu(event, messageId, messageElement) {
    try {
        event.preventDefault();
        event.stopPropagation();
        console.log('Context menu triggered for message:', messageId);
        contextMenuMessageId = messageId;
        contextMenuMessageElement = messageElement;
        const contextMenu = document.getElementById('messageContextMenu');
        if (!contextMenu) {
            console.error('Context menu element not found');
            return;
        }
        updateSelectMessageOption();
        const rect = contextMenu.getBoundingClientRect();
        let x = event.clientX;
        let y = event.clientY;
        if (x + 200 > window.innerWidth) {
            x = window.innerWidth - 200 - 10;
        }
        if (y + 400 > window.innerHeight) {
            y = window.innerHeight - 400 - 10;
        }
        contextMenu.style.left = x + 'px';
        contextMenu.style.top = y + 'px';
        contextMenu.style.display = 'block';
        setTimeout(() => {
            document.addEventListener('click', hideMessageContextMenu);
        }, 10);
    } catch (error) {
        console.error('Error showing context menu:', error);
    }
}
function hideMessageContextMenu() {
    const contextMenu = document.getElementById('messageContextMenu');
    contextMenu.style.display = 'none';
    contextMenuMessageId = null;
    contextMenuMessageElement = null;
    document.removeEventListener('click', hideMessageContextMenu);
}
function replyToMessage() {
    if (!contextMenuMessageId) return;
    const messageContent = contextMenuMessageElement.querySelector('.message-bubble').textContent.trim();
    const shortContent = messageContent.length > 50 ? messageContent.substring(0, 50) + '...' : messageContent;
    showReplyPreview(contextMenuMessageId, shortContent);
    hideMessageContextMenu();
}
function copyMessage() {
    if (!contextMenuMessageElement) return;
    const messageBubble = contextMenuMessageElement.querySelector('.message-bubble');
    let messageContent = '';
    const contentDiv = messageBubble.querySelector('div[style*="display: inline-block"]');
    if (contentDiv) {
        const timeElement = messageBubble.querySelector('div[style*="float: right"]');
        const clonedBubble = messageBubble.cloneNode(true);
        const timeInClone = clonedBubble.querySelector('div[style*="float: right"]');
        if (timeInClone) timeInClone.remove();
        const pinIndicator = clonedBubble.querySelector('.pin-indicator');
        if (pinIndicator) pinIndicator.remove();
        const reactions = clonedBubble.querySelector('.message-reactions');
        if (reactions) reactions.remove();
        messageContent = clonedBubble.textContent.trim();
    } else {
        messageContent = messageBubble.textContent.trim();
        messageContent = messageContent.replace(/\s*\d{1,2}:\d{2}(\s*(AM|PM))?\s*$/, '');
    }
    if (messageContent) {
        navigator.clipboard.writeText(messageContent).then(() => {
            showNotification(getTranslation('chat.messageCopiedToClipboard') || 'Message copied to clipboard', 'success');
        }).catch(() => {
            showNotification(getTranslation('chat.failedToCopyMessage') || 'Failed to copy message', 'error');
        });
    } else {
        showNotification(getTranslation('chat.noTextToCopy') || 'No text to copy', 'error');
    }
    hideMessageContextMenu();
}
function forwardMessage() {
    if (!contextMenuMessageId || !contextMenuMessageElement) return;
    const messageBubble = contextMenuMessageElement.querySelector('.message-bubble');
    let messageContent = '';
    const contentDiv = messageBubble.querySelector('div[style*="display: inline-block"]');
    if (contentDiv) {
        const clonedBubble = messageBubble.cloneNode(true);
        const timeInClone = clonedBubble.querySelector('div[style*="float: right"]');
        if (timeInClone) timeInClone.remove();
        const pinIndicator = clonedBubble.querySelector('.pin-indicator');
        if (pinIndicator) pinIndicator.remove();
        const reactions = clonedBubble.querySelector('.message-reactions');
        if (reactions) reactions.remove();
        messageContent = clonedBubble.textContent.trim();
    } else {
        messageContent = messageBubble.textContent.trim();
        messageContent = messageContent.replace(/\s*\d{1,2}:\d{2}(\s*(AM|PM))?\s*$/, '');
    }
    if (!messageContent) {
        showNotification(getTranslation('chat.noContentToForward') || 'No content to forward', 'error');
        hideMessageContextMenu();
        return;
    }
    showForwardModal(messageContent);
    hideMessageContextMenu();
}
function showForwardModal(messageContent) {
    const modal = document.createElement('div');
    modal.id = 'forwardModal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        z-index: 10001;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
    `;
    modal.innerHTML = `
        <div style="
            background: rgba(255, 255, 255, 0.95);
            backdrop-filter: blur(20px);
            border-radius: 16px;
            padding: 24px;
            max-width: 500px;
            width: 100%;
            max-height: 80vh;
            overflow-y: auto;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
        ">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                <h3 style="margin: 0; color: #1E293B; font-size: 18px; font-weight: 600;">Forward Message</h3>
                <button onclick="closeForwardModal()" style="
                    background: none;
                    border: none;
                    color: #64748B;
                    cursor: pointer;
                    padding: 4px;
                    border-radius: 6px;
                    transition: all 0.2s ease;
                " onmouseover="this.style.background='rgba(148, 163, 184, 0.2)'" onmouseout="this.style.background='none'">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                </button>
            </div>
            <div style="
                background: rgba(148, 163, 184, 0.1);
                border-radius: 12px;
                padding: 16px;
                margin-bottom: 20px;
                border-left: 3px solid #10B981;
            ">
                <div style="font-size: 12px; color: #10B981; font-weight: 600; margin-bottom: 8px;">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display: inline-block; vertical-align: middle; margin-right: 6px;">
                        <path d="M15 17l5-5-5-5"/>
                        <path d="M4 18v-2a4 4 0 0 1 4-4h12"/>
                    </svg>
                    Message to Forward
                </div>
                <div style="color: #64748B; font-size: 14px; max-height: 100px; overflow-y: auto;">${messageContent}</div>
            </div>
            <div style="margin-bottom: 20px;">
                <label style="display: block; margin-bottom: 8px; color: #1E293B; font-weight: 500; font-size: 14px;">Select Contact:</label>
                <input type="text" id="contactSearch" placeholder="Search contacts..." style="
                    width: 100%;
                    padding: 12px;
                    border: 1px solid rgba(148, 163, 184, 0.3);
                    border-radius: 8px;
                    background: rgba(255, 255, 255, 0.8);
                    color: #1E293B;
                    font-size: 14px;
                    margin-bottom: 12px;
                    font-family: inherit;
                ">
                <div id="contactsList" style="
                    max-height: 200px;
                    overflow-y: auto;
                    border: 1px solid rgba(148, 163, 184, 0.2);
                    border-radius: 8px;
                    background: rgba(255, 255, 255, 0.5);
                ">
                    <div style="padding: 20px; text-align: center; color: #64748B;">
                        Loading contacts...
                    </div>
                </div>
            </div>
            <div style="margin-bottom: 20px;">
                <label style="display: block; margin-bottom: 8px; color: #1E293B; font-weight: 500; font-size: 14px;">Add a comment (optional):</label>
                <textarea id="forwardComment" placeholder="Add your message..." style="
                    width: 100%;
                    padding: 12px;
                    border: 1px solid rgba(148, 163, 184, 0.3);
                    border-radius: 8px;
                    background: rgba(255, 255, 255, 0.8);
                    color: #1E293B;
                    font-size: 14px;
                    resize: vertical;
                    min-height: 60px;
                    font-family: inherit;
                " rows="2"></textarea>
            </div>
            <div style="display: flex; gap: 12px; justify-content: flex-end;">
                <button onclick="closeForwardModal()" style="
                    padding: 10px 20px;
                    background: rgba(148, 163, 184, 0.2);
                    border: none;
                    border-radius: 8px;
                    color: #64748B;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.2s ease;
                " onmouseover="this.style.background='rgba(148, 163, 184, 0.3)'" onmouseout="this.style.background='rgba(148, 163, 184, 0.2)'">
                    Cancel
                </button>
                <button id="forwardButton" onclick="sendForwardedMessageToContact()" disabled style="
                    padding: 10px 20px;
                    background: rgba(148, 163, 184, 0.3);
                    border: none;
                    border-radius: 8px;
                    color: white;
                    font-weight: 500;
                    cursor: not-allowed;
                    transition: all 0.2s ease;
                ">
                    Forward
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    loadContactsForForward(messageContent);
}
function closeForwardModal() {
    const modal = document.getElementById('forwardModal');
    if (modal) {
        modal.remove();
    }
}
let selectedContactForForward = null;
let forwardMessageContent = '';
async function loadContactsForForward(messageContent) {
    forwardMessageContent = messageContent;
    try {
        if (!window.supabaseClient) {
            throw new Error('Supabase not available');
        }
        const { data: { user } } = await window.supabaseClient.auth.getUser();
        if (!user) {
            throw new Error('User not authenticated');
        }
        const { data: friends, error } = await window.supabaseClient
            .from('friendships')
            .select(`
                friend_id,
                friend:profiles!friendships_friend_id_fkey(id, username, full_name, profile_picture_url)
            `)
            .eq('user_id', user.id)
            .eq('status', 'accepted');
        if (error) throw error;
        const contactsList = document.getElementById('contactsList');
        const contactSearch = document.getElementById('contactSearch');
        let currentPartnerId = null;
        if (window.chatSupabase && window.chatSupabase.getOtherUser) {
            const otherUser = window.chatSupabase.getOtherUser();
            if (otherUser) {
                currentPartnerId = otherUser.id;
            }
        }
        console.log('Current partner ID to exclude:', currentPartnerId);
        console.log('All friends before filtering:', friends.map(f => ({ id: f.friend.id, name: f.friend.username })));
        const availableFriends = friends.filter(friendship => {
            const shouldInclude = friendship.friend.id !== currentPartnerId;
            console.log(`Friend ${friendship.friend.username} (ID: ${friendship.friend.id}) - Include: ${shouldInclude}`);
            return shouldInclude;
        });
        console.log('Available friends after filtering:', availableFriends.map(f => ({ id: f.friend.id, name: f.friend.username })));
        if (!availableFriends || availableFriends.length === 0) {
            const message = currentPartnerId
                ? 'No other contacts available to forward to.'
                : 'No contacts found. Add friends to forward messages.';
            contactsList.innerHTML = `
                <div style="padding: 20px; text-align: center; color: #64748B;">
                    ${message}
                </div>
            `;
            return;
        }
        displayContacts(availableFriends);
        contactSearch.addEventListener('input', (e) => {
            const searchTerm = e.target.value.toLowerCase();
            const filteredFriends = availableFriends.filter(friendship => {
                const friend = friendship.friend;
                return (friend.full_name && friend.full_name.toLowerCase().includes(searchTerm)) ||
                    (friend.username && friend.username.toLowerCase().includes(searchTerm));
            });
            displayContacts(filteredFriends);
        });
    } catch (error) {
        console.error('Error loading contacts:', error);
        document.getElementById('contactsList').innerHTML = `
            <div style="padding: 20px; text-align: center; color: #EF4444;">
                Error loading contacts
            </div>
        `;
    }
}
function displayContacts(friendships) {
    const contactsList = document.getElementById('contactsList');
    if (!friendships || friendships.length === 0) {
        contactsList.innerHTML = `
            <div style="padding: 20px; text-align: center; color: #64748B;">
                No contacts match your search
            </div>
        `;
        return;
    }
    contactsList.innerHTML = friendships.map(friendship => {
        const friend = friendship.friend;
        const initials = friend.full_name
            ? friend.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
            : friend.username.substring(0, 2).toUpperCase();
        const avatarUrl = friend.profile_picture_url ||
            `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='20' fill='%233B82F6'/%3E%3Ctext x='20' y='26' font-size='16' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
        return `
            <div class="contact-item" onclick="selectContactForForward('${friend.id}', '${friend.full_name || friend.username}', this)" style="
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 12px 16px;
                cursor: pointer;
                transition: all 0.2s ease;
                border-bottom: 1px solid rgba(148, 163, 184, 0.1);
            " onmouseover="this.style.background='rgba(16, 185, 129, 0.1)'" onmouseout="this.style.background='transparent'">
                <img src="${avatarUrl}" alt="${friend.full_name || friend.username}" style="
                    width: 40px;
                    height: 40px;
                    border-radius: 50%;
                    object-fit: cover;
                ">
                <div style="flex: 1;">
                    <div style="font-weight: 500; color: #1E293B; font-size: 14px;">
                        ${friend.full_name || friend.username}
                    </div>
                    ${friend.username && friend.full_name ? `<div style="font-size: 12px; color: #64748B;">@${friend.username}</div>` : ''}
                </div>
                <div class="contact-check" style="
                    width: 20px;
                    height: 20px;
                    border: 2px solid #94A3B8;
                    border-radius: 50%;
                    display: none;
                    align-items: center;
                    justify-content: center;
                ">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="3">
                        <polyline points="20,6 9,17 4,12"/>
                    </svg>
                </div>
            </div>
        `;
    }).join('');
}
function selectContactForForward(contactId, contactName, element) {
    document.querySelectorAll('.contact-item').forEach(item => {
        item.style.background = 'transparent';
        item.querySelector('.contact-check').style.display = 'none';
    });
    selectedContactForForward = contactId;
    element.style.background = 'rgba(16, 185, 129, 0.2)';
    element.querySelector('.contact-check').style.display = 'flex';
    const forwardButton = document.getElementById('forwardButton');
    forwardButton.disabled = false;
    forwardButton.style.background = 'linear-gradient(135deg, #10B981, #059669)';
    forwardButton.style.cursor = 'pointer';
    forwardButton.onmouseover = function () { this.style.transform = 'translateY(-1px)'; };
    forwardButton.onmouseout = function () { this.style.transform = 'translateY(0)'; };
}
async function sendForwardedMessageToContact() {
    if (!selectedContactForForward || !forwardMessageContent) {
        showNotification(getTranslation('chat.pleaseSelectContact') || 'Please select a contact', 'error');
        return;
    }
    try {
        const comment = document.getElementById('forwardComment').value.trim();
        let forwardedContent = `📤 Forwarded message:\n\n${forwardMessageContent}`;
        if (comment) {
            forwardedContent = `${comment}\n\n${forwardedContent}`;
        }
        const { data: { user } } = await window.supabaseClient.auth.getUser();
        if (!user) {
            throw new Error('User not authenticated');
        }
        if (window.chatSupabase && window.chatSupabase.getOrCreateConversation) {
            const conversationId = await window.chatSupabase.getOrCreateConversation(user.id, selectedContactForForward);
            if (!conversationId) {
                throw new Error('Failed to create conversation');
            }
            const { data, error } = await window.supabaseClient
                .from('messages')
                .insert([{
                    conversation_id: conversationId,
                    sender_id: user.id,
                    content: forwardedContent,
                    message_type: 'text',
                    status: 'sent'
                }]);
            if (error) throw error;
            showNotification(getTranslation('chat.messageForwardedSuccessfully') || 'Message forwarded successfully', 'success');
            closeForwardModal();
        } else {
            throw new Error('Chat service not available');
        }
    } catch (error) {
        console.error('Error forwarding message:', error);
        showNotification(getTranslation('chat.failedToForwardMessage') || 'Failed to forward message', 'error');
    }
}
function starMessage() {
    if (!contextMenuMessageId) return;
    showNotification(getTranslation('chat.starFeatureComingSoon') || 'Star feature coming soon', 'info');
    hideMessageContextMenu();
}
function pinMessage() {
    if (!contextMenuMessageId || !window.chatSupabase) return;
    window.chatSupabase.togglePin(contextMenuMessageId).then(() => {
        showNotification(getTranslation('chat.messagePinnedSuccessfully') || 'Message pinned successfully', 'success');
        if (window.chatSupabase.loadMessages) {
            window.chatSupabase.loadMessages();
        }
    }).catch((error) => {
        console.error('Error pinning message:', error);
        showNotification(getTranslation('chat.failedToPinMessage') || 'Failed to pin message', 'error');
    });
    hideMessageContextMenu();
}
function deleteMessage() {
    if (!contextMenuMessageId || !window.chatSupabase) return;
    if (confirm(getTranslation('chat.confirmDeleteMessage') || 'Are you sure you want to delete this message?')) {
        window.chatSupabase.deleteMessage(contextMenuMessageId).then(() => {
            showNotification(getTranslation('chat.messageDeleted') || 'Message deleted', 'success');
            if (contextMenuMessageElement) {
                contextMenuMessageElement.remove();
            }
        }).catch((error) => {
            console.error('Error deleting message:', error);
            showNotification(getTranslation('chat.failedToDeleteMessage') || 'Failed to delete message', 'error');
        });
    }
    hideMessageContextMenu();
}
function selectMessage() {
    if (!contextMenuMessageElement) return;
    if (!isSelectionMode) {
        toggleSelectionMode();
    }
    if (!contextMenuMessageElement.querySelector('.message-checkbox')) {
        addCheckboxToMessage(contextMenuMessageElement);
    }
    toggleMessageSelection(contextMenuMessageElement);
    hideMessageContextMenu();
}
function updateSelectMessageOption() {
    const selectMenuItem = document.querySelector('.context-menu-item[onclick="selectMessage()"]');
    if (selectMenuItem) {
        if (isSelectionMode) {
            selectMenuItem.classList.add('active');
            selectMenuItem.querySelector('span').textContent = 'Selection Mode Active';
        } else {
            selectMenuItem.classList.remove('active');
            selectMenuItem.querySelector('span').textContent = 'Select';
        }
    }
}
function shareMessage() {
    if (!contextMenuMessageId) return;
    showNotification(getTranslation('chat.shareFeatureComingSoon') || 'Share feature coming soon', 'info');
    hideMessageContextMenu();
}
function addQuickReaction(emoji) {
    if (!contextMenuMessageId || !window.chatSupabase) return;
    window.chatSupabase.addReaction(contextMenuMessageId, emoji).then(() => {
        showNotification(`Reacted with ${emoji}`, 'success');
        if (window.chatSupabase.loadReactions) {
            window.chatSupabase.loadReactions(contextMenuMessageId);
        }
    }).catch((error) => {
        console.error('Error adding reaction:', error);
        showNotification(getTranslation('chat.failedToAddReaction') || 'Failed to add reaction', 'error');
    });
    hideMessageContextMenu();
}
function showMoreReactions() {
    hideMessageContextMenu();
    if (contextMenuMessageElement) {
        const event = { target: contextMenuMessageElement };
        showReactionPicker(event, contextMenuMessageId);
    }
}
function showReplyPreview(messageId, content) {
    const inputBar = document.querySelector('.input-bar');
    const existingPreview = document.querySelector('.reply-preview');
    if (existingPreview) {
        existingPreview.remove();
    }
    const replyPreview = document.createElement('div');
    replyPreview.className = 'reply-preview';
    replyPreview.innerHTML = `
        <div class="reply-preview-content">
            <div class="reply-preview-header">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M9 17l-5-5 5-5"/>
                    <path d="M20 18v-2a4 4 0 0 0-4-4H4"/>
                </svg>
                <span>Replying to message</span>
                <button class="reply-preview-close" onclick="closeReplyPreview()">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                </button>
            </div>
            <div class="reply-preview-text">${content}</div>
        </div>
    `;
    inputBar.insertBefore(replyPreview, inputBar.firstChild);
    window.replyToMessageId = messageId;
    document.getElementById('messageInput').focus();
}
function closeReplyPreview() {
    const replyPreview = document.querySelector('.reply-preview');
    if (replyPreview) {
        replyPreview.remove();
    }
    window.replyToMessageId = null;
}
const replyPreviewStyles = `
.reply-preview {
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(20px);
    border-radius: 12px;
    margin-bottom: 8px;
    padding: 12px;
    border-left: 3px solid #10B981;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}
.reply-preview-content {
    display: flex;
    flex-direction: column;
    gap: 6px;
}
.reply-preview-header {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: #10B981;
    font-weight: 600;
}
.reply-preview-close {
    margin-left: auto;
    background: none;
    border: none;
    color: #64748B;
    cursor: pointer;
    padding: 4px;
    border-radius: 6px;
    transition: all 0.2s ease;
}
.reply-preview-close:hover {
    background: rgba(148, 163, 184, 0.2);
    color: #1E293B;
}
.reply-preview-text {
    font-size: 13px;
    color: #64748B;
    font-style: italic;
}
.message.selected {
    background: rgba(16, 185, 129, 0.2);
    border-radius: 8px;
}
`;
const styleSheet = document.createElement('style');
styleSheet.textContent = replyPreviewStyles;
document.head.appendChild(styleSheet);
window.showMessageContextMenu = showMessageContextMenu;
window.hideMessageContextMenu = hideMessageContextMenu;
window.replyToMessage = replyToMessage;
window.copyMessage = copyMessage;
window.forwardMessage = forwardMessage;
window.starMessage = starMessage;
window.pinMessage = pinMessage;
window.deleteMessage = deleteMessage;
window.selectMessage = selectMessage;
window.shareMessage = shareMessage;
window.addQuickReaction = addQuickReaction;
window.showMoreReactions = showMoreReactions;
window.closeReplyPreview = closeReplyPreview;
window.showForwardModal = showForwardModal;
window.closeForwardModal = closeForwardModal;
window.loadContactsForForward = loadContactsForForward;
window.displayContacts = displayContacts;
window.selectContactForForward = selectContactForForward;
window.sendForwardedMessageToContact = sendForwardedMessageToContact;
document.addEventListener('DOMContentLoaded', function () {
    console.log('Initializing context menu...');
    const contextMenu = document.getElementById('messageContextMenu');
    if (!contextMenu) {
        console.error('Context menu element not found in DOM');
    } else {
        console.log('Context menu element found and ready');
    }
    document.addEventListener('click', function (event) {
        const contextMenu = document.getElementById('messageContextMenu');
        if (contextMenu && !contextMenu.contains(event.target)) {
            hideMessageContextMenu();
        }
    });
});