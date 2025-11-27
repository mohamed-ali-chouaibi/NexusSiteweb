function getTranslation(key) {
    if (typeof t === 'function') {
        return t(key);
    }
    return null;
}
let currentStories = [];
let currentStoryIndex = 0;
let storyTimer = null;
let isTyping = false;
async function loadStories(retryCount = 0) {
    try {
        if (!window.supabaseClient) {
            if (retryCount < 50) {
                setTimeout(() => loadStories(retryCount + 1), 100);
            }
            return;
        }
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) {
            console.log('No session, skipping stories');
            return;
        }
        const currentUserId = session.user.id;
        console.log('📖 Loading stories for user:', currentUserId);
        const { data: sentFriendships } = await window.supabaseClient
            .from('friendships')
            .select('friend_id')
            .eq('user_id', currentUserId)
            .eq('status', 'accepted');
        const { data: receivedFriendships } = await window.supabaseClient
            .from('friendships')
            .select('user_id')
            .eq('friend_id', currentUserId)
            .eq('status', 'accepted');
        console.log('👥 Sent friendships:', sentFriendships);
        console.log('👥 Received friendships:', receivedFriendships);
        const userIds = [currentUserId];
        if (sentFriendships && sentFriendships.length > 0) {
            userIds.push(...sentFriendships.map(f => f.friend_id));
        }
        if (receivedFriendships && receivedFriendships.length > 0) {
            userIds.push(...receivedFriendships.map(f => f.user_id));
        }
        console.log('📋 Loading stories from users:', userIds);
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { data: stories, error } = await window.supabaseClient
            .from('stories')
            .select('*, profiles(*)')
            .in('user_id', userIds)
            .gte('created_at', twentyFourHoursAgo)
            .order('created_at', { ascending: false });
        console.log('📚 Stories loaded:', stories);
        if (error) {
            console.error('❌ Error loading stories:', error);
            console.error('Error details:', error.message, error.details, error.hint);
            document.getElementById('storiesContainer').innerHTML += `
                <div style="padding: 20px; text-align: center; color: #EF4444;">
                    <p>${getTranslation('stories.errorLoadingStories') || 'Error loading stories'}</p>
                    <button onclick="location.reload()" style="margin-top: 10px; padding: 8px 16px; background: #10B981; color: white; border: none; border-radius: 8px; cursor: pointer;">${getTranslation('stories.retry') || 'Retry'}</button>
                </div>
            `;
            return;
        }
        if (!stories || stories.length === 0) {
            console.log('ℹ️ No stories found');
            return;
        }
        console.log(`✅ Found ${stories.length} stories`);
        const storiesByUser = {};
        stories.forEach(story => {
            if (!storiesByUser[story.user_id]) {
                storiesByUser[story.user_id] = {
                    user: story.profiles,
                    stories: []
                };
            }
            storiesByUser[story.user_id].stories.push(story);
        });
        console.log('👥 Stories grouped by user:', Object.keys(storiesByUser).length, 'users');
        Object.entries(storiesByUser).forEach(([userId, data]) => {
            console.log(`  User ${data.user.full_name || data.user.username}: ${data.stories.length} stories`);
        });
        const container = document.getElementById('storiesContainer');
        const allUserStories = Object.values(storiesByUser);
        const myStories = allUserStories.find(us => us.user.id === currentUserId);
        const otherStories = allUserStories.filter(us => us.user.id !== currentUserId);
        if (myStories) {
            const storyCard = createStoryCard(myStories);
            container.appendChild(storyCard);
        }
        otherStories.forEach(userStories => {
            const storyCard = createStoryCard(userStories);
            container.appendChild(storyCard);
        });
        console.log('✅ Stories displayed successfully');
    } catch (error) {
        console.error('Error loading stories:', error);
    }
}
function createStoryCard(userStories) {
    try {
        const user = userStories.user;
        const latestStory = userStories.stories[0];
        if (!user || !latestStory) {
            console.error('Invalid story data:', userStories);
            return document.createElement('div');
        }
        const initials = user.full_name
            ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
            : 'U';
        const avatarUrl = user.profile_picture_url ||
            `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='20' fill='%233B82F6'/%3E%3Ctext x='20' y='26' font-size='16' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
        const timeAgo = latestStory.created_at ? getTimeAgo(latestStory.created_at) : 'Just now';
        const card = document.createElement('div');
        card.className = 'story-card';
        card.onclick = () => viewStory(userStories);
        card.innerHTML = `
            <div class="story-image story-unseen" style="background-image: url('${latestStory.media_url}');">
                <img src="${avatarUrl}" alt="${user.full_name || 'User'}" class="story-avatar">
                <div class="story-gradient"></div>
            </div>
            <div class="story-info">
                <span class="story-name">${user.full_name || user.username || 'User'}</span>
                <span class="story-time">${timeAgo}</span>
            </div>
        `;
        return card;
    } catch (error) {
        console.error('Error creating story card:', error);
        return document.createElement('div');
    }
}
function viewStory(userStories) {
    currentStories = userStories.stories;
    currentStoryIndex = 0;
    const viewer = document.createElement('div');
    viewer.className = 'story-viewer active';
    viewer.id = 'storyViewer';
    viewer.innerHTML = `
        <div class="story-viewer-content">
            <div class="story-progress-bars" id="storyProgressBars"></div>
            <div class="story-viewer-header">
                <img src="${userStories.user.profile_picture_url || 'default-avatar.svg'}" alt="Avatar" class="story-viewer-avatar">
                <div class="story-viewer-info">
                    <div class="story-viewer-name">${userStories.user.full_name || userStories.user.username}</div>
                    <div class="story-viewer-time" id="storyViewerTime"></div>
                </div>
                <div style="display: flex; gap: 8px; align-items: center;">
                    <button onclick="toggleStoryMute()" style="width: 32px; height: 32px; background: transparent; border: none; color: white; font-size: 20px; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                        <span id="muteIcon">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>
                            </svg>
                        </span>
                    </button>
                    <button style="width: 32px; height: 32px; background: transparent; border: none; color: white; font-size: 20px; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="1"/>
                            <circle cx="19" cy="12" r="1"/>
                            <circle cx="5" cy="12" r="1"/>
                        </svg>
                    </button>
                    <button class="story-viewer-close" onclick="closeStoryViewer()">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"/>
                            <line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                    </button>
                </div>
            </div>
            <img src="" alt="Story" class="story-viewer-image" id="storyViewerImage">
            <div class="story-music-badge" id="storyMusicBadge" style="display: none; position: absolute; top: 80px; left: 16px; padding: 8px 12px; background: rgba(0, 0, 0, 0.6); backdrop-filter: blur(10px); border-radius: 8px; color: white; font-size: 12px; display: flex; align-items: center; gap: 6px; z-index: 10003;">
                <span class="music-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M9 18V5l12-2v13"/>
                        <circle cx="6" cy="18" r="3"/>
                        <circle cx="18" cy="16" r="3"/>
                    </svg>
                </span>
                <span class="music-text" id="storyMusicText"></span>
            </div>
            <!-- Story Actions -->
            <div style="position: absolute; bottom: 16px; left: 16px; right: 16px; display: flex; gap: 8px; z-index: 10003;">
                <input type="text" id="storyReplyInput" placeholder="${getTranslation('stories.replyTo') || 'Reply to'} ${userStories.user.full_name || userStories.user.username}..." style="flex: 1; padding: 12px 16px; background: transparent; border: 2px solid rgba(255, 255, 255, 0.8); border-radius: 24px; color: white; font-size: 14px; outline: none;" onkeypress="if(event.key === 'Enter') sendStoryReply()" onfocus="pauseStory()" onblur="resumeStory()">
                <button id="dashboardLikeBtn" onclick="toggleDashboardStoryLike()" style="width: 44px; height: 44px; background: transparent; border: 2px solid rgba(255, 255, 255, 0.8); border-radius: 50%; color: white; font-size: 20px; cursor: pointer; transition: all 0.3s ease; display: flex; align-items: center; justify-content: center;">
                    <span id="dashboardLikeIcon">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                        </svg>
                    </span>
                </button>
                <button onclick="sendStoryReply()" style="width: 44px; height: 44px; background: transparent; border: 2px solid rgba(255, 255, 255, 0.8); border-radius: 50%; color: white; font-size: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="22" y1="2" x2="11" y2="13"/>
                        <polygon points="22,2 15,22 11,13 2,9 22,2"/>
                    </svg>
                </button>
            </div>
            <!-- Like Count -->
            <div id="dashboardLikeCount" style="position: absolute; bottom: 70px; left: 16px; padding: 6px 10px; background: rgba(0, 0, 0, 0.7); backdrop-filter: blur(10px); border-radius: 12px; color: white; font-size: 12px; font-weight: 600; z-index: 10003; display: none;">
                <span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                    </svg>
                </span>
                <span id="dashboardLikeCountText">0</span>
            </div>
            <audio id="storyAudio" loop></audio>
        </div>
    `;
    document.body.appendChild(viewer);
    const progressBars = document.getElementById('storyProgressBars');
    currentStories.forEach((_, index) => {
        const bar = document.createElement('div');
        bar.className = 'story-progress-bar';
        bar.innerHTML = '<div class="story-progress-fill"></div>';
        progressBars.appendChild(bar);
    });
    showStoryAtIndex(0);
    viewer.addEventListener('click', (e) => {
        if (e.target.closest('.story-viewer-close')) return;
        if (e.target.closest('.story-music-badge')) return;
        if (e.target.closest('button')) return;
        if (e.target.closest('input')) return;
        const rect = viewer.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const halfWidth = rect.width / 2;
        if (clickX < halfWidth) {
            previousStory();
        } else {
            nextStory();
        }
    });
}
function showStoryAtIndex(index) {
    if (index < 0 || index >= currentStories.length) {
        closeStoryViewer();
        return;
    }
    currentStoryIndex = index;
    const story = currentStories[index];
    document.getElementById('storyViewerImage').src = story.media_url;
    document.getElementById('storyViewerTime').textContent = getTimeAgo(story.created_at);
    checkDashboardStoryLiked(story.id);
    const musicBadge = document.getElementById('storyMusicBadge');
    const musicText = document.getElementById('storyMusicText');
    const audio = document.getElementById('storyAudio');
    if (story.music_title && story.music_artist) {
        musicText.textContent = `${story.music_title} - ${story.music_artist}`;
        musicBadge.style.display = 'flex';
    } else {
        musicBadge.style.display = 'none';
        audio.pause();
    }
    const progressBars = document.querySelectorAll('.story-progress-fill');
    progressBars.forEach((bar, i) => {
        bar.classList.remove('active');
        if (i < index) {
            bar.style.width = '100%';
        } else if (i === index) {
            bar.style.width = '0%';
            bar.classList.add('active');
        } else {
            bar.style.width = '0%';
        }
    });
    if (storyTimer) {
        clearTimeout(storyTimer);
    }
    if (!isTyping) {
        storyTimer = setTimeout(() => {
            if (document.getElementById('storyViewer') && !isTyping) {
                nextStory();
            }
        }, 5000);
    }
}
function nextStory() {
    showStoryAtIndex(currentStoryIndex + 1);
}
function previousStory() {
    showStoryAtIndex(currentStoryIndex - 1);
}
function closeStoryViewer() {
    const viewer = document.getElementById('storyViewer');
    if (viewer) {
        if (storyTimer) {
            clearTimeout(storyTimer);
            storyTimer = null;
        }
        const audio = document.getElementById('storyAudio');
        if (audio) {
            audio.pause();
            audio.src = '';
        }
        viewer.remove();
    }
}
function pauseStory() {
    isTyping = true;
    if (storyTimer) {
        clearTimeout(storyTimer);
        storyTimer = null;
    }
    const activeBar = document.querySelector('.story-progress-fill.active');
    if (activeBar) {
        activeBar.style.animationPlayState = 'paused';
    }
}
function resumeStory() {
    isTyping = false;
    const activeBar = document.querySelector('.story-progress-fill.active');
    if (activeBar) {
        activeBar.style.animationPlayState = 'running';
    }
    if (document.getElementById('storyViewer')) {
        storyTimer = setTimeout(() => {
            if (document.getElementById('storyViewer') && !isTyping) {
                nextStory();
            }
        }, 5000);
    }
}
function createStory() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                localStorage.setItem('storyImageData', event.target.result);
                window.location.href = 'story-editor.html';
            };
            reader.readAsDataURL(file);
        }
    };
    input.click();
}
async function uploadStory(file) {
    try {
        if (!window.supabaseClient) return;
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) return;
        showNotification(getTranslation('stories.uploadingStory') || '📤 Uploading story...');
        const fileExt = file.name.split('.').pop();
        const fileName = `${session.user.id}/${Date.now()}.${fileExt}`;
        const { error: uploadError } = await window.supabaseClient.storage
            .from('stories')
            .upload(fileName, file);
        if (uploadError) throw uploadError;
        const { data: urlData } = window.supabaseClient.storage
            .from('stories')
            .getPublicUrl(fileName);
        const { error: insertError } = await window.supabaseClient
            .from('stories')
            .insert([{
                user_id: session.user.id,
                media_url: urlData.publicUrl,
                media_type: file.type.startsWith('video') ? 'video' : 'image'
            }]);
        if (insertError) throw insertError;
        showNotification(getTranslation('stories.storyPosted') || '✅ Story posted!');
        document.getElementById('storiesContainer').innerHTML = `
            <div class="story-card create-story" onclick="createStory()">
                <div class="story-image create-story-bg">
                    <div class="create-story-icon">➕</div>
                </div>
                <div class="story-info">
                    <span class="story-name">Create Story</span>
                </div>
            </div>
        `;
        loadStories();
    } catch (error) {
        console.error('Error uploading story:', error);
        showNotification(getTranslation('stories.failedToUploadStory') || 'Failed to upload story');
    }
}
function viewAllStories() {
    window.location.href = 'all-stories.html';
}
function getTimeAgo(timestamp) {
    try {
        const now = new Date();
        const time = timestamp instanceof Date ? timestamp : new Date(timestamp);
        if (isNaN(time.getTime())) {
            return getTranslation('stories.justNow') || 'Just now';
        }
        const diff = Math.floor((now - time) / 1000);
        if (diff < 60) return getTranslation('stories.justNow') || 'Just now';
        if (diff < 3600) return `${Math.floor(diff / 60)}${getTranslation('stories.minutesAgo') || 'm ago'}`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}${getTranslation('stories.hoursAgo') || 'h ago'}`;
        return `${Math.floor(diff / 86400)}${getTranslation('stories.daysAgo') || 'd ago'}`;
    } catch (error) {
        console.error('Error in getTimeAgo:', error);
        return getTranslation('stories.justNow') || 'Just now';
    }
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
        z-index: 20000;
        animation: slideDown 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    setTimeout(() => {
        notification.style.animation = 'fadeOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadStories);
} else {
    loadStories();
}
async function toggleDashboardStoryLike() {
    try {
        if (!window.supabaseClient || !currentStories) return;
        const currentStory = currentStories[currentStoryIndex];
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) return;
        const likeBtn = document.getElementById('dashboardLikeBtn');
        const likeIcon = document.getElementById('dashboardLikeIcon');
        const isLiked = likeIcon.textContent === '❤️';
        if (isLiked) {
            likeIcon.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
            `;
            likeBtn.style.borderColor = 'rgba(255, 255, 255, 0.8)';
        } else {
            likeIcon.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
            `;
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
            if (currentStory.user_id !== session.user.id) {
                sendDashboardStoryReaction(currentStory);
            }
        }
        updateDashboardLikeCount(currentStory.id);
    } catch (error) {
        console.error('Error toggling like:', error);
    }
}
function toggleStoryMute() {
    const audio = document.getElementById('storyAudio');
    const muteIcon = document.getElementById('muteIcon');
    if (audio.muted) {
        audio.muted = false;
        muteIcon.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>
            </svg>
        `;
    } else {
        audio.muted = true;
        muteIcon.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                <line x1="23" y1="9" x2="17" y2="15"/>
                <line x1="17" y1="9" x2="23" y2="15"/>
            </svg>
        `;
    }
}
function shareStory() {
    showNotification(getTranslation('stories.shareFeatureComingSoon') || 'Share feature coming soon!');
}
async function updateDashboardLikeCount(storyId) {
    try {
        const { count } = await window.supabaseClient
            .from('story_reactions')
            .select('*', { count: 'exact', head: true })
            .eq('story_id', storyId);
        const likeCountDiv = document.getElementById('dashboardLikeCount');
        const likeCountText = document.getElementById('dashboardLikeCountText');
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
async function checkDashboardStoryLiked(storyId) {
    try {
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) return;
        const { data: existingLike } = await window.supabaseClient
            .from('story_reactions')
            .select('id')
            .eq('story_id', storyId)
            .eq('user_id', session.user.id)
            .single();
        const likeBtn = document.getElementById('dashboardLikeBtn');
        const likeIcon = document.getElementById('dashboardLikeIcon');
        if (likeBtn && likeIcon) {
            if (existingLike) {
                likeIcon.innerHTML = `
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                    </svg>
                `;
                likeBtn.style.borderColor = '#EF4444';
            } else {
                likeIcon.innerHTML = `
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                    </svg>
                `;
                likeBtn.style.borderColor = 'rgba(255, 255, 255, 0.8)';
            }
        }
        await updateDashboardLikeCount(storyId);
    } catch (error) {
        console.error('Error checking like:', error);
    }
}
async function sendDashboardStoryReaction(story) {
    try {
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) return;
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
                content: '<svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg> ' + (getTranslation('stories.likedYourStory') || 'Liked your story'),
                message_type: 'story_reaction'
            }]);
    } catch (error) {
        console.error('Error sending reaction:', error);
    }
}
async function sendStoryReply() {
    try {
        const replyInput = document.getElementById('storyReplyInput');
        const reply = replyInput?.value?.trim();
        if (!reply) return;
        if (!currentStories || currentStoryIndex === undefined) {
            console.error('No current story');
            showNotification(getTranslation('stories.errorNoStorySelected') || 'Error: No story selected');
            return;
        }
        const currentStory = currentStories[currentStoryIndex];
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) {
            showNotification(getTranslation('stories.pleaseLoginFirst') || 'Please login first');
            return;
        }
        if (currentStory.user_id === session.user.id) {
            showNotification(getTranslation('stories.cannotReplyToOwnStory') || 'Cannot reply to your own story');
            replyInput.value = '';
            return;
        }
        replyInput.value = '';
        showNotification(getTranslation('stories.sendingReply') || 'Sending reply...');
        const { data: myConvs, error: convError } = await window.supabaseClient
            .from('conversation_participants')
            .select('conversation_id')
            .eq('user_id', session.user.id);
        if (convError) {
            console.error('Error fetching conversations:', convError);
            showNotification(getTranslation('stories.errorFindingConversation') || 'Error finding conversation');
            return;
        }
        if (!myConvs || myConvs.length === 0) {
            showNotification(getTranslation('stories.noConversationsFound') || 'No conversations found. Start a chat first!');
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
            showNotification(getTranslation('stories.noConversationFound') || 'No conversation found. Start a chat with this user first!');
            return;
        }
        const { error: insertError } = await window.supabaseClient
            .from('messages')
            .insert([{
                conversation_id: conversationId,
                sender_id: session.user.id,
                content: `<svg class="inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20l-4-4H6.5a2.5 2.5 0 0 1 0-5"/></svg> ${getTranslation('stories.repliedToStory') || 'Replied to story'}: "${reply}"`,
                message_type: 'story_reply'
            }]);
        if (insertError) {
            console.error('Error inserting message:', insertError);
            showNotification((getTranslation('stories.failedToSendReply') || 'Failed to send reply') + ': ' + insertError.message);
            return;
        }
        showNotification(getTranslation('stories.replySent') || '✅ Reply sent!');
    } catch (error) {
        console.error('Error replying:', error);
        showNotification((getTranslation('stories.failedToSendReply') || 'Failed to send reply') + ': ' + error.message);
    }
}