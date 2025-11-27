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
async function checkAuth() {
    try {
        await waitForSupabase();
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error || !session) {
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
async function loadProfile() {
    try {
        const user = await checkAuth();
        if (!user) return;
        currentUser = user;
        const { data: profile, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single();
        if (error) throw error;
        document.getElementById('nameInput').value = profile.full_name || '';
        document.getElementById('usernameInput').value = profile.username || '';
        document.getElementById('bioInput').value = profile.bio || '';
        const bioLength = (profile.bio || '').length;
        document.getElementById('charCount').textContent = bioLength;
        if (profile.profile_picture_url) {
            document.getElementById('profilePic').src = profile.profile_picture_url;
        }
        if (profile.cover_photo_url) {
            document.getElementById('coverPhoto').style.backgroundImage = `url(${profile.cover_photo_url})`;
        }
        await loadStats();
    } catch (error) {
        console.error('Error loading profile:', error);
        showNotification(getTranslation('profile.failedToLoadProfile') || 'Failed to load profile');
    }
}
async function loadStats() {
    try {
        const { count: friendsCount } = await supabase
            .from('friendships')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', currentUser.id)
            .eq('status', 'accepted');
        document.getElementById('friendsCount').textContent = friendsCount || 0;
        const { count: messagesCount } = await supabase
            .from('messages')
            .select('*', { count: 'exact', head: true })
            .eq('sender_id', currentUser.id);
        document.getElementById('messagesCount').textContent = messagesCount || 0;
        const { count: callsCount } = await supabase
            .from('calls')
            .select('*', { count: 'exact', head: true })
            .or(`caller_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`)
            .eq('status', 'ended');
        document.getElementById('callsCount').textContent = callsCount || 0;
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}
async function saveProfile() {
    try {
        const saveBtn = document.getElementById('saveBtn');
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px;"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17,21 17,13 7,13 7,21"/><polyline points="7,3 7,8 15,8"/></svg><span>' + (getTranslation('profile.saving') || 'Saving...') + '</span>';
        const fullName = document.getElementById('nameInput').value.trim();
        const username = document.getElementById('usernameInput').value.trim();
        const bio = document.getElementById('bioInput').value.trim();
        if (!fullName) {
            showNotification(getTranslation('profile.pleaseEnterFullName') || 'Please enter your full name');
            saveBtn.disabled = false;
            saveBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px;"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17,21 17,13 7,13 7,21"/><polyline points="7,3 7,8 15,8"/></svg><span>' + (getTranslation('profile.saveChanges') || 'Save Changes') + '</span>';
            return;
        }
        if (!username) {
            showNotification(getTranslation('profile.pleaseEnterUsername') || 'Please enter a username');
            saveBtn.disabled = false;
            saveBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px;"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17,21 17,13 7,13 7,21"/><polyline points="7,3 7,8 15,8"/></svg><span>' + (getTranslation('profile.saveChanges') || 'Save Changes') + '</span>';
            return;
        }
        const { data: existingUser } = await supabase
            .from('profiles')
            .select('id')
            .eq('username', username)
            .neq('id', currentUser.id)
            .single();
        if (existingUser) {
            showNotification(getTranslation('profile.usernameAlreadyTaken') || 'Username is already taken');
            saveBtn.disabled = false;
            saveBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px;"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17,21 17,13 7,13 7,21"/><polyline points="7,3 7,8 15,8"/></svg><span>' + (getTranslation('profile.saveChanges') || 'Save Changes') + '</span>';
            return;
        }
        const { error } = await supabase
            .from('profiles')
            .update({
                full_name: fullName,
                username: username,
                bio: bio,
                updated_at: new Date().toISOString()
            })
            .eq('id', currentUser.id);
        if (error) throw error;
        showNotification(getTranslation('profile.profileUpdatedSuccessfully') || '✅ Profile updated successfully!');
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px;"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17,21 17,13 7,13 7,21"/><polyline points="7,3 7,8 15,8"/></svg><span>' + (getTranslation('profile.saveChanges') || 'Save Changes') + '</span>';
    } catch (error) {
        console.error('Error saving profile:', error);
        showNotification(getTranslation('profile.failedToSaveProfile') || 'Failed to save profile');
        const saveBtn = document.getElementById('saveBtn');
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px;"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17,21 17,13 7,13 7,21"/><polyline points="7,3 7,8 15,8"/></svg><span>' + (getTranslation('profile.saveChanges') || 'Save Changes') + '</span>';
    }
}
async function uploadProfilePicture(file) {
    try {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            showNotification(getTranslation('profile.pleaseSelectImageFile') || 'Please select an image file');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            showNotification(getTranslation('profile.imageSizeTooLarge') || 'Image size must be less than 5MB');
            return;
        }
        showNotification(getTranslation('profile.uploadingProfilePicture') || '📤 Uploading profile picture...');
        const fileExt = file.name.split('.').pop();
        const fileName = `${currentUser.id}/profile.${fileExt}`;
        const { error: uploadError } = await supabase.storage
            .from('profile-pictures')
            .upload(fileName, file, {
                cacheControl: '3600',
                upsert: true
            });
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage
            .from('profile-pictures')
            .getPublicUrl(fileName);
        const { error: updateError } = await supabase
            .from('profiles')
            .update({
                profile_picture_url: urlData.publicUrl,
                updated_at: new Date().toISOString()
            })
            .eq('id', currentUser.id);
        if (updateError) throw updateError;
        document.getElementById('profilePic').src = urlData.publicUrl;
        showNotification(getTranslation('profile.profilePictureUpdated') || '✅ Profile picture updated!');
    } catch (error) {
        console.error('Error uploading profile picture:', error);
        showNotification(getTranslation('profile.failedToUploadProfilePicture') || 'Failed to upload profile picture');
    }
}
async function uploadCoverPhoto(file) {
    try {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            showNotification(getTranslation('profile.pleaseSelectImageFile') || 'Please select an image file');
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            showNotification(getTranslation('profile.coverImageSizeTooLarge') || 'Image size must be less than 10MB');
            return;
        }
        showNotification(getTranslation('profile.uploadingCoverPhoto') || '📤 Uploading cover photo...');
        const fileExt = file.name.split('.').pop();
        const fileName = `${currentUser.id}/cover.${fileExt}`;
        const { error: uploadError } = await supabase.storage
            .from('profile-pictures')
            .upload(fileName, file, {
                cacheControl: '3600',
                upsert: true
            });
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage
            .from('profile-pictures')
            .getPublicUrl(fileName);
        const { error: updateError } = await supabase
            .from('profiles')
            .update({
                cover_photo_url: urlData.publicUrl,
                updated_at: new Date().toISOString()
            })
            .eq('id', currentUser.id);
        if (updateError) throw updateError;
        document.getElementById('coverPhoto').style.backgroundImage = `url(${urlData.publicUrl})`;
        showNotification(getTranslation('profile.coverPhotoUpdated') || '✅ Cover photo updated!');
    } catch (error) {
        console.error('Error uploading cover photo:', error);
        showNotification(getTranslation('profile.failedToUploadCoverPhoto') || 'Failed to upload cover photo');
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
        z-index: 10000;
        animation: slideDown 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    setTimeout(() => {
        notification.style.animation = 'fadeOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}
async function initProfile() {
    await loadProfile();
    document.getElementById('saveBtn').addEventListener('click', saveProfile);
    document.getElementById('profileInput').addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
            uploadProfilePicture(e.target.files[0]);
        }
    });
    document.getElementById('coverInput').addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
            uploadCoverPhoto(e.target.files[0]);
        }
    });
    document.getElementById('bioInput').addEventListener('input', (e) => {
        document.getElementById('charCount').textContent = e.target.value.length;
    });
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProfile);
} else {
    initProfile();
}
window.profileSupabase = {
    saveProfile,
    uploadProfilePicture,
    uploadCoverPhoto,
    loadProfile
};