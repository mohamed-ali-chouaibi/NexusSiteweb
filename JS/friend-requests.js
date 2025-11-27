const SUPABASE_URL = 'https://dekrjkvtoftwmzpceynd.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRla3Jqa3Z0b2Z0d216cGNleW5kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI5NTg1NDgsImV4cCI6MjA3ODUzNDU0OH0.RrdgVIld6ccyw0BOjzmNINNUo1Ewls4na3PQAn6bVus';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
let currentUser = null;
function navigateWithAnimation(url) {
    document.body.classList.add('page-exit');
    setTimeout(() => {
        window.location.href = url;
    }, 400);
}
async function checkAuth() {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            window.location.href = 'auth.html';
            return null;
        }
        return session.user;
    } catch (error) {
        console.error('Auth check error:', error);
        window.location.href = 'auth.html';
        return null;
    }
}
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 16px 24px;
        background: ${type === 'error' ? 'linear-gradient(135deg, #EF4444, #DC2626)' : 'linear-gradient(135deg, #10B981, #059669)'};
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
}
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { opacity: 0; transform: translateX(100px); }
        to { opacity: 1; transform: translateX(0); }
    }
    @keyframes slideOut {
        from { opacity: 1; transform: translateX(0); }
        to { opacity: 0; transform: translateX(100px); }
    }
    @keyframes fadeInUp {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
    }
    .loading-message {
        text-align: center;
        padding: 40px;
        color: #64748B;
        font-size: 15px;
    }
`;
document.head.appendChild(style);
function getTimeAgo(date) {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
    return new Date(date).toLocaleDateString();
}
async function loadIncomingRequests() {
    const incomingList = document.getElementById('incomingList');
    try {
        const { data, error } = await supabase
            .from('friendships')
            .select(`
                *,
                requester:profiles!friendships_user_id_fkey(*)
            `)
            .eq('friend_id', currentUser.id)
            .eq('status', 'pending')
            .order('created_at', { ascending: false });
        if (error) throw error;
        document.getElementById('incomingCount').textContent = data?.length || 0;
        if (!data || data.length === 0) {
            incomingList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-illustration">🎉</div>
                    <h2 class="empty-title">All Caught Up!</h2>
                    <p class="empty-subtitle">You don't have any pending friend requests</p>
                </div>
            `;
            return;
        }
        incomingList.innerHTML = data.map((request, index) => {
            const user = request.requester;
            const initials = user.full_name
                ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
                : 'U';
            const colors = ['#3B82F6', '#EC4899', '#F59E0B', '#8B5CF6', '#10B981'];
            const randomColor = colors[Math.floor(Math.random() * colors.length)];
            const avatarUrl = user.profile_picture_url || 
                `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'%3E%3Ccircle cx='40' cy='40' r='40' fill='${randomColor.replace('#', '%23')}'/%3E%3Ctext x='40' y='52' font-size='32' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
            return `
                <div class="request-card" style="animation: fadeInUp 0.4s ease ${index * 0.1}s both;" data-request-id="${request.id}">
                    <img src="${avatarUrl}" alt="Avatar" class="request-avatar">
                    <div class="request-info">
                        <h3 class="request-name">${user.full_name || user.username || 'User'}</h3>
                        <p class="request-username">@${user.username || 'unknown'}</p>
                        <div class="common-interests">${user.bio || 'No bio yet'}</div>
                        <div class="request-time">${getTimeAgo(request.created_at)}</div>
                    </div>
                    <div class="request-actions">
                        <button class="accept-btn" onclick="acceptRequest('${request.id}')">✓ Accept</button>
                        <button class="delete-btn" onclick="deleteRequest('${request.id}')">✗ Delete</button>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading incoming requests:', error);
        incomingList.innerHTML = '<div class="loading-message">Error loading requests</div>';
    }
}
async function loadSentRequests() {
    const sentList = document.getElementById('sentList');
    try {
        const { data, error } = await supabase
            .from('friendships')
            .select(`
                *,
                recipient:profiles!friendships_friend_id_fkey(*)
            `)
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: false });
        if (error) throw error;
        const pendingCount = data?.filter(r => r.status === 'pending').length || 0;
        document.getElementById('sentCount').textContent = pendingCount;
        if (!data || data.length === 0) {
            sentList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-illustration">📤</div>
                    <h2 class="empty-title">No Sent Requests</h2>
                    <p class="empty-subtitle">You haven't sent any friend requests yet</p>
                </div>
            `;
            return;
        }
        sentList.innerHTML = data.map((request, index) => {
            const user = request.recipient;
            const initials = user.full_name
                ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
                : 'U';
            const colors = ['#3B82F6', '#EC4899', '#F59E0B', '#8B5CF6', '#10B981'];
            const randomColor = colors[Math.floor(Math.random() * colors.length)];
            const avatarUrl = user.profile_picture_url || 
                `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='70' height='70' viewBox='0 0 70 70'%3E%3Ccircle cx='35' cy='35' r='35' fill='${randomColor.replace('#', '%23')}'/%3E%3Ctext x='35' y='45' font-size='28' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
            const statusClass = request.status === 'accepted' ? 'accepted' : 'pending';
            const statusIcon = request.status === 'accepted' ? '❤️' : '⏳';
            const statusText = request.status === 'accepted' ? 'Accepted' : 'Pending';
            const timeText = request.status === 'accepted' 
                ? `Accepted ${getTimeAgo(request.updated_at)}`
                : `Sent ${getTimeAgo(request.created_at)}`;
            const actionButton = request.status === 'accepted'
                ? `<button class="message-btn" onclick="navigateWithAnimation('chat.html')">💬 Message</button>`
                : `<button class="cancel-btn" onclick="cancelRequest('${request.id}')">Cancel</button>`;
            return `
                <div class="sent-card" style="animation: fadeInUp 0.4s ease ${index * 0.1}s both;" data-request-id="${request.id}">
                    <img src="${avatarUrl}" alt="Avatar" class="sent-avatar">
                    <div class="sent-info">
                        <h3 class="sent-name">${user.full_name || user.username || 'User'}</h3>
                        <p class="sent-username">@${user.username || 'unknown'}</p>
                        <div class="sent-status ${statusClass}">
                            <span class="status-icon">${statusIcon}</span>
                            <span class="status-text">${statusText}</span>
                        </div>
                        <div class="sent-time">${timeText}</div>
                    </div>
                    ${actionButton}
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading sent requests:', error);
        sentList.innerHTML = '<div class="loading-message">Error loading requests</div>';
    }
}
async function acceptRequest(requestId) {
    try {
        const { error } = await supabase
            .from('friendships')
            .update({ status: 'accepted' })
            .eq('id', requestId);
        if (error) throw error;
        showNotification('Friend request accepted! 🎉', 'success');
        const card = document.querySelector(`[data-request-id="${requestId}"]`);
        if (card) {
            card.style.animation = 'fadeOut 0.3s ease';
            setTimeout(() => {
                loadIncomingRequests();
            }, 300);
        }
    } catch (error) {
        console.error('Error accepting request:', error);
        showNotification('Failed to accept request', 'error');
    }
}
async function deleteRequest(requestId) {
    try {
        const { error } = await supabase
            .from('friendships')
            .delete()
            .eq('id', requestId);
        if (error) throw error;
        showNotification('Request deleted', 'success');
        const card = document.querySelector(`[data-request-id="${requestId}"]`);
        if (card) {
            card.style.animation = 'fadeOut 0.3s ease';
            setTimeout(() => {
                loadIncomingRequests();
            }, 300);
        }
    } catch (error) {
        console.error('Error deleting request:', error);
        showNotification('Failed to delete request', 'error');
    }
}
async function cancelRequest(requestId) {
    try {
        const { error } = await supabase
            .from('friendships')
            .delete()
            .eq('id', requestId);
        if (error) throw error;
        showNotification('Request cancelled', 'success');
        const card = document.querySelector(`[data-request-id="${requestId}"]`);
        if (card) {
            card.style.animation = 'fadeOut 0.3s ease';
            setTimeout(() => {
                loadSentRequests();
            }, 300);
        }
    } catch (error) {
        console.error('Error cancelling request:', error);
        showNotification('Failed to cancel request', 'error');
    }
}
function switchTab(tab) {
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');
    const contents = document.querySelectorAll('.tab-content');
    contents.forEach(c => c.classList.remove('active'));
    document.getElementById(tab + '-content').classList.add('active');
}
const fadeOutStyle = document.createElement('style');
fadeOutStyle.textContent = `
    @keyframes fadeOut {
        from { opacity: 1; transform: scale(1); }
        to { opacity: 0; transform: scale(0.9); }
    }
`;
document.head.appendChild(fadeOutStyle);
async function init() {
    const user = await checkAuth();
    if (!user) return;
    currentUser = user;
    await Promise.all([
        loadIncomingRequests(),
        loadSentRequests()
    ]);
}
init();