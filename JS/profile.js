function getTranslation(key) {
    if (typeof t === 'function') {
        return t(key);
    }
    return null;
}
let profileData = {
    name: 'Your Name',
    username: 'yourname',
    bio: 'Living life one message at a time ✨',
    theme: 'emerald',
    profilePic: null,
    coverPhoto: null
};
function loadProfileData() {
    const saved = localStorage.getItem('nexusProfile');
    if (saved) {
        profileData = JSON.parse(saved);
        applyProfileData();
    }
}
function applyProfileData() {
    document.getElementById('nameInput').value = profileData.name;
    document.getElementById('usernameInput').value = profileData.username;
    document.getElementById('bioInput').value = profileData.bio;
    document.getElementById('charCount').textContent = profileData.bio.length;
    if (profileData.profilePic) {
        document.getElementById('profilePic').src = profileData.profilePic;
    }
    if (profileData.coverPhoto) {
        document.getElementById('coverPhoto').style.backgroundImage = `url(${profileData.coverPhoto})`;
        document.getElementById('coverPhoto').style.backgroundSize = 'cover';
        document.getElementById('coverPhoto').style.backgroundPosition = 'center';
    }
    document.querySelectorAll('.theme-card').forEach(card => {
        card.classList.remove('active');
        if (card.querySelector(`.theme-preview.${profileData.theme}`)) {
            card.classList.add('active');
        }
    });
}
function saveProfileData() {
    localStorage.setItem('nexusProfile', JSON.stringify(profileData));
}
function navigateWithAnimation(url) {
    document.body.classList.add('page-exit');
    setTimeout(() => window.location.href = url, 400);
}
const bioInput = document.getElementById('bioInput');
const charCount = document.getElementById('charCount');
bioInput.addEventListener('input', () => {
    charCount.textContent = bioInput.value.length;
    profileData.bio = bioInput.value;
});
const nameInput = document.getElementById('nameInput');
nameInput.addEventListener('input', () => {
    profileData.name = nameInput.value;
});
const usernameInput = document.getElementById('usernameInput');
usernameInput.addEventListener('input', () => {
    let username = usernameInput.value.trim();
    username = username.replace('@', '');
    username = username.replace(/[^a-zA-Z0-9_]/g, '');
    usernameInput.value = username;
    profileData.username = username;
});
usernameInput.addEventListener('blur', () => {
    if (usernameInput.value.trim() === '') {
        usernameInput.value = 'yourname';
        profileData.username = 'yourname';
    }
});
const profileInput = document.getElementById('profileInput');
profileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        if (file.size > 5 * 1024 * 1024) {
            showNotification(getTranslation('profile.imageTooLarge') || 'Image too large! Max 5MB', 'error');
            return;
        }
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = document.getElementById('profilePic');
            img.src = event.target.result;
            profileData.profilePic = event.target.result;
            showNotification(getTranslation('profile.profilePictureUpdated') || 'Profile picture updated! 📸');
        };
        reader.readAsDataURL(file);
    }
});
const coverInput = document.getElementById('coverInput');
coverInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        if (file.size > 5 * 1024 * 1024) {
            showNotification(getTranslation('profile.imageTooLarge') || 'Image too large! Max 5MB', 'error');
            return;
        }
        const reader = new FileReader();
        reader.onload = (event) => {
            const cover = document.getElementById('coverPhoto');
            cover.style.backgroundImage = `url(${event.target.result})`;
            cover.style.backgroundSize = 'cover';
            cover.style.backgroundPosition = 'center';
            profileData.coverPhoto = event.target.result;
            showNotification(getTranslation('profile.coverPhotoUpdated') || 'Cover photo updated! 📷');
        };
        reader.readAsDataURL(file);
    }
});
function selectTheme(theme) {
    document.querySelectorAll('.theme-card').forEach(c => c.classList.remove('active'));
    event.target.closest('.theme-card').classList.add('active');
    profileData.theme = theme;
    const themeColors = {
        emerald: { primary: '#10B981', secondary: '#059669', gradient: 'linear-gradient(135deg, #10B981, #059669)' },
        blue: { primary: '#3B82F6', secondary: '#2563EB', gradient: 'linear-gradient(135deg, #3B82F6, #2563EB)' },
        purple: { primary: '#A855F7', secondary: '#9333EA', gradient: 'linear-gradient(135deg, #A855F7, #9333EA)' },
        pink: { primary: '#EC4899', secondary: '#DB2777', gradient: 'linear-gradient(135deg, #EC4899, #DB2777)' }
    };
    const colors = themeColors[theme];
    document.documentElement.style.setProperty('--theme-primary', colors.primary);
    document.documentElement.style.setProperty('--theme-secondary', colors.secondary);
    document.documentElement.style.setProperty('--theme-gradient', colors.gradient);
    localStorage.setItem('nexusTheme', theme);
    applyThemeToPage(colors);
    const themeName = getTranslation(`profile.theme${theme.charAt(0).toUpperCase() + theme.slice(1)}`) || theme.charAt(0).toUpperCase() + theme.slice(1);
    showNotification((getTranslation('profile.themeChangedTo') || 'Theme changed to') + ` ${themeName}! 🎨`);
}
function applyThemeToPage(colors) {
    const saveBtn = document.querySelector('.save-btn');
    if (saveBtn) {
        saveBtn.style.background = colors.gradient;
    }
    document.querySelectorAll('.stat-box').forEach(box => {
        box.style.borderColor = colors.primary + '40';
    });
    const styleSheet = document.createElement('style');
    styleSheet.textContent = `
        .input-field:focus {
            border-color: ${colors.primary} !important;
        }
        .bio-input:focus {
            border-color: ${colors.primary} !important;
        }
        .theme-card.active .theme-preview {
            border-color: ${colors.primary} !important;
        }
    `;
    document.head.appendChild(styleSheet);
}
function loadTheme() {
    const savedTheme = localStorage.getItem('nexusTheme') || 'emerald';
    const themeColors = {
        emerald: { primary: '#10B981', secondary: '#059669', gradient: 'linear-gradient(135deg, #10B981, #059669)' },
        blue: { primary: '#3B82F6', secondary: '#2563EB', gradient: 'linear-gradient(135deg, #3B82F6, #2563EB)' },
        purple: { primary: '#A855F7', secondary: '#9333EA', gradient: 'linear-gradient(135deg, #A855F7, #9333EA)' },
        pink: { primary: '#EC4899', secondary: '#DB2777', gradient: 'linear-gradient(135deg, #EC4899, #DB2777)' }
    };
    const colors = themeColors[savedTheme];
    document.documentElement.style.setProperty('--theme-primary', colors.primary);
    document.documentElement.style.setProperty('--theme-secondary', colors.secondary);
    document.documentElement.style.setProperty('--theme-gradient', colors.gradient);
    applyThemeToPage(colors);
}
document.querySelector('.save-btn').addEventListener('click', () => {
    if (nameInput.value.trim() === '') {
        showNotification(getTranslation('profile.pleaseEnterName') || 'Please enter your name', 'error');
        nameInput.focus();
        return;
    }
    if (usernameInput.value.trim() === '') {
        showNotification(getTranslation('profile.pleaseEnterUsername') || 'Please enter a username', 'error');
        usernameInput.focus();
        return;
    }
    saveProfileData();
    showNotification(getTranslation('profile.profileSavedSuccessfully') || 'Profile saved successfully! ✓');
    const saveBtn = document.querySelector('.save-btn');
    saveBtn.style.transform = 'scale(0.95)';
    setTimeout(() => {
        saveBtn.style.transform = 'scale(1)';
    }, 200);
});
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    const bgColor = type === 'error' 
        ? 'linear-gradient(135deg, #EF4444, #DC2626)' 
        : 'linear-gradient(135deg, #10B981, #059669)';
    notification.style.cssText = `
        position: fixed; top: 20px; right: 20px; padding: 16px 24px;
        background: ${bgColor}; color: white;
        border-radius: 12px; font-weight: 600; z-index: 1000;
        box-shadow: 0 4px 16px rgba(16, 185, 129, 0.4); 
        animation: slideIn 0.4s ease;
        max-width: 300px;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.4s ease';
        setTimeout(() => notification.remove(), 400);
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
    .save-btn {
        transition: transform 0.2s ease;
    }
`;
document.head.appendChild(style);
loadProfileData();
loadTheme();