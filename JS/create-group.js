let supabase;
let currentUser = null;
let selectedMembers = new Set();
let allFriends = [];
let selectedGroupPicture = null;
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
async function initCreateGroup() {
    await waitForSupabase();
    const user = await checkAuth();
    if (!user) return;
    currentUser = user;
    setupEventListeners();
    await loadFriends();
}
function setupEventListeners() {
    const groupNameInput = document.getElementById('groupNameInput');
    const nameCharCount = document.getElementById('nameCharCount');
    groupNameInput.addEventListener('input', () => {
        nameCharCount.textContent = groupNameInput.value.length;
        updateCreateButtonState();
    });
    const groupDescriptionInput = document.getElementById('groupDescriptionInput');
    const descCharCount = document.getElementById('descCharCount');
    groupDescriptionInput.addEventListener('input', () => {
        descCharCount.textContent = groupDescriptionInput.value.length;
    });
    const groupPictureInput = document.getElementById('groupPictureInput');
    groupPictureInput.addEventListener('change', handleGroupPictureUpload);
    const memberSearchInput = document.getElementById('memberSearchInput');
    memberSearchInput.addEventListener('input', handleMemberSearch);
    document.getElementById('createGroupBtn').addEventListener('click', createGroup);
    document.getElementById('mobileCreateBtn').addEventListener('click', createGroup);
}
function handleGroupPictureUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
        showNotification('Please select an image file', 'error');
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        showNotification('Image size must be less than 5MB', 'error');
        return;
    }
    selectedGroupPicture = file;
    const reader = new FileReader();
    reader.onload = (e) => {
        document.getElementById('groupPicture').src = e.target.result;
    };
    reader.readAsDataURL(file);
    showNotification('Group picture selected!', 'success');
}
async function loadFriends() {
    const friendsList = document.getElementById('friendsList');
    try {
        const { data: sentFriendships, error: error1 } = await supabase
            .from('friendships')
            .select('*, friend:profiles!friendships_friend_id_fkey(*)')
            .eq('user_id', currentUser.id)
            .eq('status', 'accepted');
        const { data: receivedFriendships, error: error2 } = await supabase
            .from('friendships')
            .select('*, friend:profiles!friendships_user_id_fkey(*)')
            .eq('friend_id', currentUser.id)
            .eq('status', 'accepted');
        if (error1) throw error1;
        if (error2) throw error2;
        allFriends = [
            ...(sentFriendships || []).map(f => f.friend),
            ...(receivedFriendships || []).map(f => f.friend)
        ].filter(friend => friend && friend.id); 
        if (allFriends.length === 0) {
            friendsList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                            <circle cx="9" cy="7" r="4"/>
                            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                        </svg>
                    </div>
                    <p>No friends found. Add some friends first!</p>
                    <button onclick="navigateWithAnimation('add-friends.html')" style="
                        margin-top: 16px;
                        padding: 12px 24px;
                        background: linear-gradient(135deg, #10B981, #059669);
                        color: white;
                        border: none;
                        border-radius: 8px;
                        cursor: pointer;
                        font-weight: 600;
                    ">Add Friends</button>
                </div>
            `;
            return;
        }
        displayFriends(allFriends);
    } catch (error) {
        console.error('Error loading friends:', error);
        friendsList.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="15" y1="9" x2="9" y2="15"/>
                        <line x1="9" y1="9" x2="15" y2="15"/>
                    </svg>
                </div>
                <p>Error loading friends</p>
            </div>
        `;
    }
}
function displayFriends(friends) {
    const friendsList = document.getElementById('friendsList');
    if (friends.length === 0) {
        friendsList.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="11" cy="11" r="8"/>
                        <path d="m21 21-4.35-4.35"/>
                    </svg>
                </div>
                <p>No friends match your search</p>
            </div>
        `;
        return;
    }
    friendsList.innerHTML = friends.map(friend => {
        const initials = friend.full_name
            ? friend.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
            : 'U';
        const colors = ['#3B82F6', '#EC4899', '#F59E0B', '#8B5CF6', '#10B981'];
        const randomColor = colors[Math.floor(Math.random() * colors.length)];
        const avatarUrl = friend.profile_picture_url ||
            `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='45' height='45' viewBox='0 0 45 45'%3E%3Ccircle cx='22.5' cy='22.5' r='22.5' fill='${randomColor.replace('#', '%23')}'/%3E%3Ctext x='22.5' y='29' font-size='18' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
        const isSelected = selectedMembers.has(friend.id);
        return `
            <div class="friend-item ${isSelected ? 'selected' : ''}" onclick="toggleMember('${friend.id}')">
                <img src="${avatarUrl}" alt="Avatar" class="friend-avatar">
                <div class="friend-info">
                    <div class="friend-name">${friend.full_name || friend.username || 'User'}</div>
                    <div class="friend-username">@${friend.username || 'unknown'}</div>
                </div>
                <div class="friend-checkbox"></div>
            </div>
        `;
    }).join('');
}
function toggleMember(friendId) {
    const friend = allFriends.find(f => f.id === friendId);
    if (!friend) return;
    if (selectedMembers.has(friendId)) {
        selectedMembers.delete(friendId);
    } else {
        selectedMembers.add(friendId);
    }
    updateSelectedMembersDisplay();
    updateFriendItemDisplay(friendId);
    updateCreateButtonState();
}
function updateSelectedMembersDisplay() {
    const selectedMembersList = document.getElementById('selectedMembersList');
    const selectedCount = document.getElementById('selectedCount');
    selectedCount.textContent = selectedMembers.size;
    if (selectedMembers.size === 0) {
        selectedMembersList.innerHTML = `
            <div style="color: #64748B; font-style: italic; padding: 8px;">
                No members selected yet
            </div>
        `;
        return;
    }
    const selectedFriends = Array.from(selectedMembers).map(id => 
        allFriends.find(f => f.id === id)
    ).filter(Boolean);
    selectedMembersList.innerHTML = selectedFriends.map(friend => {
        const initials = friend.full_name
            ? friend.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
            : 'U';
        const avatarUrl = friend.profile_picture_url ||
            `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Ccircle cx='12' cy='12' r='12' fill='white'/%3E%3Ctext x='12' y='16' font-size='10' fill='%2310B981' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
        return `
            <div class="selected-member-chip">
                <img src="${avatarUrl}" alt="Avatar" class="selected-member-avatar">
                <span>${friend.full_name || friend.username || 'User'}</span>
                <button class="remove-member-btn" onclick="toggleMember('${friend.id}')">×</button>
            </div>
        `;
    }).join('');
}
function updateFriendItemDisplay(friendId) {
    const friendItem = document.querySelector(`[onclick="toggleMember('${friendId}')"]`);
    if (friendItem) {
        if (selectedMembers.has(friendId)) {
            friendItem.classList.add('selected');
        } else {
            friendItem.classList.remove('selected');
        }
    }
}
function handleMemberSearch(e) {
    const searchTerm = e.target.value.toLowerCase().trim();
    if (!searchTerm) {
        displayFriends(allFriends);
        return;
    }
    const filteredFriends = allFriends.filter(friend => {
        const name = (friend.full_name || '').toLowerCase();
        const username = (friend.username || '').toLowerCase();
        return name.includes(searchTerm) || username.includes(searchTerm);
    });
    displayFriends(filteredFriends);
}
function updateCreateButtonState() {
    const groupName = document.getElementById('groupNameInput').value.trim();
    const hasName = groupName.length > 0;
    const hasMembers = selectedMembers.size > 0;
    const createBtn = document.getElementById('createGroupBtn');
    const mobileCreateBtn = document.getElementById('mobileCreateBtn');
    const canCreate = hasName && hasMembers;
    createBtn.disabled = !canCreate;
    mobileCreateBtn.disabled = !canCreate;
}
async function uploadGroupPicture(groupId) {
    if (!selectedGroupPicture) return null;
    try {
        const fileExt = selectedGroupPicture.name.split('.').pop();
        const fileName = `group_${groupId}_${Date.now()}.${fileExt}`;
        const filePath = `groups/${fileName}`;
        const { error: uploadError } = await supabase.storage
            .from('group-pictures')
            .upload(filePath, selectedGroupPicture, {
                cacheControl: '3600',
                upsert: false
            });
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage
            .from('group-pictures')
            .getPublicUrl(filePath);
        return urlData.publicUrl;
    } catch (error) {
        console.error('Error uploading group picture:', error);
        return null;
    }
}
async function createGroup() {
    const createBtn = document.getElementById('createGroupBtn');
    const mobileCreateBtn = document.getElementById('mobileCreateBtn');
    createBtn.disabled = true;
    mobileCreateBtn.disabled = true;
    createBtn.textContent = 'Creating...';
    mobileCreateBtn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display: inline-block; vertical-align: middle; margin-right: 8px;">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
        </svg>
        Creating Group...
    `;
    try {
        const groupName = document.getElementById('groupNameInput').value.trim();
        const groupDescription = document.getElementById('groupDescriptionInput').value.trim();
        const isPrivate = document.querySelector('input[name="privacy"]:checked').value === 'private';
        const adminOnlyMessages = document.getElementById('adminOnlyMessages').checked;
        const membersCanAdd = document.getElementById('membersCanAdd').checked;
        const joinNotifications = document.getElementById('joinNotifications').checked;
        if (!groupName) {
            throw new Error('Group name is required');
        }
        if (selectedMembers.size === 0) {
            throw new Error('Please select at least one member');
        }
        showNotification('Creating group...', 'info');
        const { data: conversation, error: convError } = await supabase
            .from('conversations')
            .insert([{
                is_group: true,
                group_name: groupName,
                group_description: groupDescription || null,
                is_private: isPrivate,
                created_by: currentUser.id,
                group_settings: {
                    admin_only_messages: adminOnlyMessages,
                    members_can_add: membersCanAdd,
                    join_notifications: joinNotifications
                }
            }])
            .select()
            .single();
        if (convError) throw convError;
        const groupId = conversation.id;
        let groupPictureUrl = null;
        if (selectedGroupPicture) {
            showNotification('Uploading group picture...', 'info');
            groupPictureUrl = await uploadGroupPicture(groupId);
            if (groupPictureUrl) {
                await supabase
                    .from('conversations')
                    .update({ group_picture_url: groupPictureUrl })
                    .eq('id', groupId);
            }
        }
        const participants = [
            {
                conversation_id: groupId,
                user_id: currentUser.id,
                is_admin: true,
                joined_at: new Date().toISOString()
            },
            ...Array.from(selectedMembers).map(memberId => ({
                conversation_id: groupId,
                user_id: memberId,
                is_admin: false,
                joined_at: new Date().toISOString()
            }))
        ];
        const { error: participantsError } = await supabase
            .from('conversation_participants')
            .insert(participants);
        if (participantsError) throw participantsError;
        const { error: messageError } = await supabase
            .from('messages')
            .insert([{
                conversation_id: groupId,
                sender_id: currentUser.id,
                content: `${groupName} group created! Welcome everyone!`,
                message_type: 'system'
            }]);
        if (messageError) console.error('Error sending welcome message:', messageError);
        if (joinNotifications) {
            const selectedFriends = Array.from(selectedMembers).map(id => 
                allFriends.find(f => f.id === id)
            ).filter(Boolean);
            for (const friend of selectedFriends) {
                await supabase
                    .from('messages')
                    .insert([{
                        conversation_id: groupId,
                        sender_id: currentUser.id,
                        content: `👋 ${friend.full_name || friend.username} joined the group`,
                        message_type: 'system'
                    }]);
            }
        }
        showNotification('Group created successfully!', 'success');
        document.querySelector('.create-group-container').classList.add('success-animation');
        setTimeout(() => {
            window.location.href = `chat.html?group=${groupId}`;
        }, 1500);
    } catch (error) {
        console.error('Error creating group:', error);
        showNotification(error.message || 'Failed to create group', 'error');
        createBtn.disabled = false;
        mobileCreateBtn.disabled = false;
        createBtn.textContent = 'Create';
        mobileCreateBtn.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display: inline-block; vertical-align: middle; margin-right: 8px;">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            Create Group
        `;
        updateCreateButtonState();
    }
}
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 16px 24px;
        background: ${type === 'error' ? 'linear-gradient(135deg, #EF4444, #DC2626)' : 
                     type === 'info' ? 'linear-gradient(135deg, #3B82F6, #2563EB)' : 
                     'linear-gradient(135deg, #10B981, #059669)'};
        color: white;
        border-radius: 12px;
        font-weight: 600;
        z-index: 10000;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
        animation: slideIn 0.3s ease;
        max-width: 300px;
    `;
    let iconSvg = '';
    if (type === 'error') {
        iconSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px;">
            <circle cx="12" cy="12" r="10"/>
            <line x1="15" y1="9" x2="9" y2="15"/>
            <line x1="9" y1="9" x2="15" y2="15"/>
        </svg>`;
    } else if (type === 'info') {
        iconSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px;">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="16" x2="12" y2="12"/>
            <line x1="12" y1="8" x2="12.01" y2="8"/>
        </svg>`;
    } else {
        iconSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px;">
            <polyline points="20,6 9,17 4,12"/>
        </svg>`;
    }
    notification.innerHTML = `${iconSvg}<span>${message}</span>`;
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
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCreateGroup);
} else {
    initCreateGroup();
}