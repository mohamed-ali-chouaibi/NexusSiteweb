let supabase;
let currentUser = null;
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
async function loadUserProfile(userId) {
    try {
        const { data, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single();
        if (error) throw error;
        return data;
    } catch (error) {
        console.error('Error loading profile:', error);
        return null;
    }
}
function updateUserSpotlight(profile) {
    if (!profile) return;
    const spotlightAvatar = document.querySelector('.spotlight-avatar');
    const spotlightName = document.querySelector('.spotlight-name');
    const spotlightBio = document.querySelector('.spotlight-bio');
    if (profile.profile_picture_url) {
        spotlightAvatar.src = profile.profile_picture_url;
    }
    if (profile.full_name) {
        spotlightName.textContent = profile.full_name;
    }
    if (profile.bio) {
        spotlightBio.textContent = profile.bio;
    }
}
async function loadFriendStats(userId) {
    try {
        const { count: friendsCount, error } = await supabase
            .from('friendships')
            .select('*', { count: 'exact', head: true })
            .or(`user_id.eq.${userId},friend_id.eq.${userId}`)
            .eq('status', 'accepted');
        if (error) throw error;
        const { count: pendingCount, error: pendingError } = await supabase
            .from('friendships')
            .select('*', { count: 'exact', head: true })
            .eq('friend_id', userId)
            .eq('status', 'pending');
        if (pendingError) throw pendingError;
        const { count: groupsCount, error: groupsError } = await supabase
            .from('conversation_participants')
            .select('conversation_id, conversations!inner(is_group)', { count: 'exact', head: true })
            .eq('user_id', userId)
            .eq('conversations.is_group', true);
        if (groupsError) console.error('Groups error:', groupsError);
        document.getElementById('friendsCount').textContent = friendsCount || 0;
        document.getElementById('groupsCount').textContent = groupsCount || 0;
        document.getElementById('newRequestsCount').textContent = pendingCount || 0;
        const badge = document.getElementById('requestsBadge');
        if (badge && pendingCount > 0) {
            badge.textContent = pendingCount;
            badge.style.display = 'flex';
        } else if (badge) {
            badge.style.display = 'none';
        }
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}
async function loadGroups(userId) {
    try {
        const { data: userGroups, error } = await supabase
            .from('conversation_participants')
            .select(`
                conversation_id,
                conversations!inner(
                    id,
                    group_name,
                    group_description,
                    group_picture_url,
                    is_group,
                    created_at
                )
            `)
            .eq('user_id', userId)
            .eq('conversations.is_group', true)
            .order('conversations(created_at)', { ascending: false })
            .limit(5);
        if (error) throw error;
        const groupsSection = document.getElementById('groupsSection');
        if (!groupsSection) return;
        const existingGroups = groupsSection.querySelectorAll('.connection-item');
        existingGroups.forEach(item => item.remove());
        if (!userGroups || userGroups.length === 0) {
            const emptyMsg = document.createElement('p');
            emptyMsg.style.cssText = 'padding: 16px; text-align: center; color: #64748B; font-size: 14px;';
            emptyMsg.setAttribute('data-translate', 'dashboard.noGroups');
            emptyMsg.textContent = 'No groups yet. Create your first group!';
            groupsSection.appendChild(emptyMsg);
            groupsSection.style.display = 'block';
            return;
        }
        userGroups.forEach(({ conversations: group }) => {
            const groupItem = createGroupItem(group);
            groupsSection.appendChild(groupItem);
        });
        groupsSection.style.display = 'block';
    } catch (error) {
        console.error('Error loading groups:', error);
    }
}
function createGroupItem(group) {
    const div = document.createElement('div');
    div.className = 'connection-item';
    div.onclick = () => navigateWithAnimation(`chat.html?group=${group.id}`);
    const avatarUrl = group.group_picture_url ||
        `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='20' fill='%238B5CF6'/%3E%3Cg transform='translate(20,20) scale(0.8)'%3E%3Cpath d='M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2' stroke='white' stroke-width='2' fill='none' transform='translate(-8,-8)'/%3E%3Ccircle cx='-1' cy='-1' r='4' stroke='white' stroke-width='2' fill='none'/%3E%3Cpath d='M23 21v-2a4 4 0 0 0-3-3.87' stroke='white' stroke-width='2' fill='none' transform='translate(-8,-8)'/%3E%3Cpath d='M16 3.13a4 4 0 0 1 0 7.75' stroke='white' stroke-width='2' fill='none' transform='translate(-8,-8)'/%3E%3C/g%3E%3C/svg%3E`;
    div.innerHTML = `
        <img src="${avatarUrl}" alt="Group" class="connection-avatar">
        <div class="connection-info">
            <div class="connection-name">${group.group_name || 'Unnamed Group'}</div>
            <div class="connection-activity" data-translate="dashboard.groupTapToOpen">Group • Tap to open</div>
        </div>
    `;
    return div;
}
async function loadCloseFriends(userId) {
    try {
        const { data: sentFriendships, error: error1 } = await supabase
            .from('friendships')
            .select('*, friend:profiles!friendships_friend_id_fkey(*)')
            .eq('user_id', userId)
            .eq('status', 'accepted')
            .limit(3);
        const { data: receivedFriendships, error: error2 } = await supabase
            .from('friendships')
            .select('*, friend:profiles!friendships_user_id_fkey(*)')
            .eq('friend_id', userId)
            .eq('status', 'accepted')
            .limit(3);
        if (error1) throw error1;
        if (error2) throw error2;
        const allFriends = [
            ...(sentFriendships || []).map(f => f.friend),
            ...(receivedFriendships || []).map(f => f.friend)
        ].slice(0, 5);
        const closeFriendsSection = document.getElementById('closeFriendsSection');
        if (!closeFriendsSection) return;
        const existingConnections = closeFriendsSection.querySelectorAll('.connection-item');
        existingConnections.forEach(item => item.remove());
        if (allFriends.length === 0) {
            const emptyMsg = document.createElement('p');
            emptyMsg.style.cssText = 'padding: 16px; text-align: center; color: #64748B; font-size: 14px;';
            emptyMsg.setAttribute('data-translate', 'dashboard.noFriends');
            emptyMsg.textContent = 'No friends yet. Start connecting!';
            closeFriendsSection.appendChild(emptyMsg);
            return;
        }
        allFriends.forEach(friend => {
            const connectionItem = createConnectionItem(friend, '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align: middle; margin-right: 4px; color: #EF4444;"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg><span data-translate="dashboard.activeNow">Active now</span>');
            closeFriendsSection.appendChild(connectionItem);
        });
    } catch (error) {
        console.error('Error loading friends:', error);
    }
}
function createConnectionItem(profile, activity) {
    const div = document.createElement('div');
    div.className = 'connection-item';
    div.onclick = () => navigateWithAnimation(`chat.html?friend=${profile.id}`);
    const initials = profile.full_name
        ? profile.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
        : 'U';
    const avatarUrl = profile.profile_picture_url ||
        `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='20' fill='%233B82F6'/%3E%3Ctext x='20' y='26' font-size='16' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
    div.innerHTML = `
        <img src="${avatarUrl}" alt="Avatar" class="connection-avatar">
        <div class="connection-info">
            <div class="connection-name">${profile.full_name || profile.username || 'User'}</div>
            <div class="connection-activity">${activity}</div>
        </div>
    `;
    return div;
}
async function loadSuggestions(userId) {
    try {
        const { data: sentRequests, error: error1 } = await supabase
            .from('friendships')
            .select('friend_id')
            .eq('user_id', userId);
        const { data: receivedRequests, error: error2 } = await supabase
            .from('friendships')
            .select('user_id')
            .eq('friend_id', userId);
        if (error1) throw error1;
        if (error2) throw error2;
        const friendIds = [
            ...(sentRequests || []).map(f => f.friend_id),
            ...(receivedRequests || []).map(f => f.user_id),
            userId 
        ];
        const { data, error } = await supabase
            .from('profiles')
            .select('*')
            .not('id', 'in', `(${friendIds.join(',')})`)
            .limit(6);
        if (error) throw error;
        const suggestionGrid = document.getElementById('suggestionGrid');
        if (!suggestionGrid) return;
        suggestionGrid.innerHTML = '';
        if (!data || data.length === 0) {
            suggestionGrid.innerHTML = '<p style="padding: 20px; text-align: center; color: #64748B;" data-translate="dashboard.noSuggestions">No suggestions available. Check back later!</p>';
            return;
        }
        data.forEach(profile => {
            const card = createSuggestionCard(profile);
            suggestionGrid.appendChild(card);
        });
    } catch (error) {
        console.error('Error loading suggestions:', error);
        const suggestionGrid = document.getElementById('suggestionGrid');
        if (suggestionGrid) {
            suggestionGrid.innerHTML = '<p style="padding: 20px; text-align: center; color: #EF4444;" data-translate="dashboard.errorLoadingSuggestions">Error loading suggestions</p>';
        }
    }
}
function createSuggestionCard(profile) {
    const div = document.createElement('div');
    div.className = 'suggestion-card';
    const initials = profile.full_name
        ? profile.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
        : 'U';
    const colors = ['#EC4899', '#F59E0B', '#3B82F6', '#8B5CF6', '#10B981'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    const avatarUrl = profile.profile_picture_url ||
        `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='60' viewBox='0 0 60 60'%3E%3Ccircle cx='30' cy='30' r='30' fill='${randomColor.replace('#', '%23')}'/%3E%3Ctext x='30' y='38' font-size='24' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
    div.innerHTML = `
        <img src="${avatarUrl}" alt="Avatar" class="suggestion-avatar">
        <h4 class="suggestion-name">${profile.full_name || profile.username || 'User'}</h4>
        <p class="suggestion-mutual" data-translate="dashboard.suggestedForYou">Suggested for you</p>
        <button class="connect-btn" data-user-id="${profile.id}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align: middle; margin-right: 4px;">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            <span data-translate="dashboard.connect">Connect</span>
        </button>
    `;
    return div;
}
async function sendFriendRequest(friendId) {
    try {
        const { data, error } = await supabase
            .from('friendships')
            .insert([
                {
                    user_id: currentUser.id,
                    friend_id: friendId,
                    status: 'pending'
                }
            ]);
        if (error) throw error;
        showNotification(getTranslation('dashboard.friendRequestSent') || 'Friend request sent!', 'success');
        return true;
    } catch (error) {
        console.error('Error sending friend request:', error);
        showNotification(error.message || getTranslation('dashboard.failedToSendRequest') || 'Failed to send request', 'error');
        return false;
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
`;
document.head.appendChild(style);
document.addEventListener('click', async (e) => {
    if (e.target.classList.contains('connect-btn')) {
        const btn = e.target;
        const friendId = btn.getAttribute('data-user-id');
        if (!friendId) return;
        const originalText = btn.textContent;
        btn.disabled = true;
        btn.textContent = getTranslation('dashboard.sending') || 'Sending...';
        const success = await sendFriendRequest(friendId);
        if (success) {
            btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align: middle; margin-right: 4px;"><polyline points="20,6 9,17 4,12"/></svg><span data-translate="dashboard.requestSent">Request Sent</span>';
            btn.style.background = 'linear-gradient(135deg, #059669, #047857)';
        } else {
            btn.textContent = originalText;
            btn.disabled = false;
        }
    }
});
const discoverySearch = document.querySelector('.discovery-search');
if (discoverySearch) {
    discoverySearch.addEventListener('click', (e) => {
        e.preventDefault();
        navigateWithAnimation('add-friends.html');
    });
}
async function initDashboard() {
    await waitForSupabase();
    const user = await checkAuth();
    if (!user) return;
    currentUser = user;
    const profile = await loadUserProfile(user.id);
    if (profile) {
        updateUserSpotlight(profile);
    }
    await Promise.all([
        loadFriendStats(user.id),
        loadCloseFriends(user.id),
        loadGroups(user.id),
        loadSuggestions(user.id),
        loadActivityFeed(user.id)
    ]);
}
async function loadActivityFeed(userId) {
    try {
        const { data: recentFriendships, error } = await supabase
            .from('friendships')
            .select(`
                *,
                user:profiles!friendships_user_id_fkey(full_name, username),
                friend:profiles!friendships_friend_id_fkey(full_name, username)
            `)
            .eq('status', 'accepted')
            .order('created_at', { ascending: false })
            .limit(5);
        if (error) throw error;
        const activityFeed = document.getElementById('activityFeed');
        if (!activityFeed) return;
        activityFeed.innerHTML = '';
        if (!recentFriendships || recentFriendships.length === 0) {
            activityFeed.innerHTML = '<p style="padding: 20px; text-align: center; color: #64748B;" data-translate="dashboard.noRecentActivity">No recent activity</p>';
            return;
        }
        recentFriendships.forEach(friendship => {
            const activityItem = document.createElement('div');
            activityItem.className = 'activity-item';
            const userName = friendship.user?.full_name || friendship.user?.username || 'Someone';
            const friendName = friendship.friend?.full_name || friendship.friend?.username || 'Someone';
            const timeAgo = getTimeAgo(new Date(friendship.created_at));
            activityItem.innerHTML = `
                <div class="activity-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: #10B981;">
                        <path d="M17 18a5 5 0 0 0-10 0"/>
                        <line x1="12" y1="2" x2="12" y2="9"/>
                        <line x1="4.22" y1="10.22" x2="5.64" y2="11.64"/>
                        <line x1="1" y1="18" x2="3" y2="18"/>
                        <line x1="21" y1="18" x2="23" y2="18"/>
                        <line x1="18.36" y1="11.64" x2="19.78" y2="10.22"/>
                        <line x1="23" y1="22" x2="1" y2="22"/>
                        <polyline points="8,6 12,2 16,6"/>
                    </svg>
                </div>
                <div class="activity-content">
                    <span><strong>${userName}</strong> ${getTranslation('dashboard.and') || 'and'} <strong>${friendName}</strong> ${getTranslation('dashboard.areNowConnected') || 'are now connected'}</span>
                    <div class="activity-time">${timeAgo}</div>
                </div>
            `;
            activityFeed.appendChild(activityItem);
        });
    } catch (error) {
        console.error('Error loading activity feed:', error);
        const activityFeed = document.getElementById('activityFeed');
        if (activityFeed) {
            activityFeed.innerHTML = '<p style="padding: 20px; text-align: center; color: #EF4444;" data-translate="dashboard.errorLoadingActivities">Error loading activities</p>';
        }
    }
}
function getTimeAgo(date) {
    try {
        const dateObj = date instanceof Date ? date : new Date(date);
        if (isNaN(dateObj.getTime())) {
            return getTranslation('dashboard.recently') || 'Recently';
        }
        const seconds = Math.floor((new Date() - dateObj) / 1000);
        if (seconds < 60) return getTranslation('dashboard.justNow') || 'Just now';
        if (seconds < 3600) return `${Math.floor(seconds / 60)} ${getTranslation('dashboard.minutesAgo') || 'minutes ago'}`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)} ${getTranslation('dashboard.hoursAgo') || 'hours ago'}`;
        if (seconds < 604800) return `${Math.floor(seconds / 86400)} ${getTranslation('dashboard.daysAgo') || 'days ago'}`;
        return dateObj.toLocaleDateString();
    } catch (error) {
        console.error('Error in getTimeAgo:', error);
        return getTranslation('dashboard.recently') || 'Recently';
    }
}
async function handleLogout() {
    try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
        localStorage.removeItem('nexusUser');
        showNotification(getTranslation('dashboard.loggedOutSuccessfully') || 'Logged out successfully!', 'success');
        setTimeout(() => {
            window.location.href = 'auth.html';
        }, 1000);
    } catch (error) {
        console.error('Logout error:', error);
        showNotification(getTranslation('dashboard.errorLoggingOut') || 'Error logging out', 'error');
    }
}
initDashboard();