let supabase;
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
waitForSupabase();
function switchTab(tab) {
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');
    document.querySelector('.tab-switcher').style.display = 'flex';
    const forms = document.querySelectorAll('.form');
    forms.forEach(f => f.classList.remove('active'));
    if (tab === 'login') {
        document.getElementById('login-form').classList.add('active');
    } else {
        document.getElementById('signup-form').classList.add('active');
    }
}
function showForgotPassword(e) {
    e.preventDefault();
    document.querySelector('.tab-switcher').style.display = 'none';
    const forms = document.querySelectorAll('.form');
    forms.forEach(f => f.classList.remove('active'));
    document.getElementById('forgot-form').classList.add('active');
}
function backToLogin(e) {
    e.preventDefault();
    document.querySelector('.tab-switcher').style.display = 'flex';
    const forms = document.querySelectorAll('.form');
    forms.forEach(f => f.classList.remove('active'));
    document.getElementById('login-form').classList.add('active');
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(t => t.classList.remove('active'));
    tabs[0].classList.add('active');
}
const profilePictureInput = document.getElementById('profilePicture');
const profilePreview = document.getElementById('profilePreview');
let selectedProfilePicture = null;
if (profilePictureInput) {
    profilePictureInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                showNotification('Image too large! Max 5MB', 'error');
                return;
            }
            if (!file.type.startsWith('image/')) {
                showNotification('Please select an image file', 'error');
                return;
            }
            selectedProfilePicture = file;
            const reader = new FileReader();
            reader.onload = function(e) {
                profilePreview.src = e.target.result;
            };
            reader.readAsDataURL(file);
        }
    });
}
async function uploadProfilePicture(file, userId) {
    try {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Math.random()}.${fileExt}`;
        const filePath = `${userId}/${fileName}`;
        const { data, error } = await supabase.storage
            .from('profile-pictures')
            .upload(filePath, file, {
                cacheControl: '3600',
                upsert: false
            });
        if (error) throw error;
        const { data: urlData } = supabase.storage
            .from('profile-pictures')
            .getPublicUrl(filePath);
        return urlData.publicUrl;
    } catch (error) {
        console.error('Error uploading profile picture:', error);
        return null;
    }
}
let usernameCheckTimeout;
async function checkUsernameAvailability(username) {
    const statusDiv = document.getElementById('usernameStatus');
    const suggestionsDiv = document.getElementById('usernameSuggestions');
    if (!username || username.length < 3) {
        statusDiv.style.display = 'none';
        suggestionsDiv.classList.remove('show');
        return false;
    }
    username = username.toLowerCase().replace(/[^a-z0-9_]/g, '');
    statusDiv.className = 'username-status checking';
    statusDiv.textContent = 'Checking availability...';
    try {
        const { data, error } = await supabase
            .from('profiles')
            .select('username')
            .eq('username', username)
            .maybeSingle();
        if (error) throw error;
        if (data) {
            statusDiv.className = 'username-status taken';
            statusDiv.textContent = '✗ Username already taken';
            await generateUsernameSuggestions(username);
            return false;
        } else {
            statusDiv.className = 'username-status available';
            statusDiv.textContent = '✓ Username available';
            suggestionsDiv.classList.remove('show');
            return true;
        }
    } catch (error) {
        console.error('Error checking username:', error);
        statusDiv.style.display = 'none';
        return false;
    }
}
async function generateUsernameSuggestions(baseUsername) {
    const suggestionsDiv = document.getElementById('usernameSuggestions');
    const suggestions = [];
    const suffixes = [
        Math.floor(Math.random() * 1000),
        Math.floor(Math.random() * 1000),
        Math.floor(Math.random() * 1000)
    ];
    for (const suffix of suffixes) {
        const suggestion = `${baseUsername}${suffix}`;
        const { data } = await supabase
            .from('profiles')
            .select('username')
            .eq('username', suggestion)
            .maybeSingle();
        if (!data) {
            suggestions.push(suggestion);
        }
    }
    const underscoreSuggestion = `${baseUsername}_${Math.floor(Math.random() * 100)}`;
    const { data: underscoreCheck } = await supabase
        .from('profiles')
        .select('username')
        .eq('username', underscoreSuggestion)
        .maybeSingle();
    if (!underscoreCheck) {
        suggestions.push(underscoreSuggestion);
    }
    if (suggestions.length > 0) {
        suggestionsDiv.innerHTML = `
            <div class="suggestions-label">Available suggestions:</div>
            ${suggestions.slice(0, 3).map(s => `
                <span class="suggestion-item" onclick="selectUsername('${s}')">${s}</span>
            `).join('')}
        `;
        suggestionsDiv.classList.add('show');
    }
}
function selectUsername(username) {
    const usernameInput = document.getElementById('usernameInput');
    usernameInput.value = username;
    usernameInput.dispatchEvent(new Event('input'));
}
const usernameInput = document.getElementById('usernameInput');
if (usernameInput) {
    usernameInput.addEventListener('input', function() {
        let cleanValue = this.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
        if (this.value !== cleanValue) {
            this.value = cleanValue;
        }
        clearTimeout(usernameCheckTimeout);
        const username = cleanValue.trim();
        usernameCheckTimeout = setTimeout(() => {
            checkUsernameAvailability(username);
        }, 500);
    });
    usernameInput.addEventListener('paste', function(e) {
        e.preventDefault();
        const pastedText = (e.clipboardData || window.clipboardData).getData('text');
        const cleanText = pastedText.toLowerCase().replace(/[^a-z0-9_]/g, '');
        const start = this.selectionStart;
        const end = this.selectionEnd;
        const currentValue = this.value;
        this.value = currentValue.substring(0, start) + cleanText + currentValue.substring(end);
        const newPosition = start + cleanText.length;
        this.setSelectionRange(newPosition, newPosition);
        this.dispatchEvent(new Event('input'));
    });
}
const phoneInput = document.getElementById('phoneInput');
if (phoneInput) {
    phoneInput.addEventListener('input', function() {
        const cleanValue = this.value.replace(/[^0-9]/g, '');
        if (this.value !== cleanValue) {
            this.value = cleanValue;
        }
    });
    phoneInput.addEventListener('paste', function(e) {
        e.preventDefault();
        const pastedText = (e.clipboardData || window.clipboardData).getData('text');
        const cleanText = pastedText.replace(/[^0-9]/g, '');
        const start = this.selectionStart;
        const end = this.selectionEnd;
        const currentValue = this.value;
        this.value = currentValue.substring(0, start) + cleanText + currentValue.substring(end);
        const newPosition = start + cleanText.length;
        this.setSelectionRange(newPosition, newPosition);
        this.dispatchEvent(new Event('input'));
    });
    phoneInput.addEventListener('keypress', function(e) {
        if ([8, 9, 27, 13].indexOf(e.keyCode) !== -1 ||
            (e.keyCode === 65 && e.ctrlKey === true) ||
            (e.keyCode === 67 && e.ctrlKey === true) ||
            (e.keyCode === 86 && e.ctrlKey === true) ||
            (e.keyCode === 88 && e.ctrlKey === true)) {
            return;
        }
        if ((e.shiftKey || (e.keyCode < 48 || e.keyCode > 57)) && (e.keyCode < 96 || e.keyCode > 105)) {
            e.preventDefault();
        }
    });
}
function showLoading(button) {
    button.disabled = true;
    button.dataset.originalText = button.textContent;
    button.textContent = 'Loading...';
}
function hideLoading(button) {
    button.disabled = false;
    button.textContent = button.dataset.originalText;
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
async function checkAuth() {
    try {
        const { data: { session } } = await supabase.auth.getSession();
    } catch (error) {
        console.error('Auth check error:', error);
    }
}
document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = e.target.querySelector('input[type="text"]').value;
    const password = e.target.querySelector('input[type="password"]').value;
    const submitBtn = e.target.querySelector('.continue-btn');
    if (!email || !password) {
        showNotification('Please fill in all fields', 'error');
        return;
    }
    showLoading(submitBtn);
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: email,
            password: password,
        });
        if (error) throw error;
        showNotification('Login successful! 🎉', 'success');
        localStorage.setItem('nexusUser', JSON.stringify(data.user));
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1000);
    } catch (error) {
        hideLoading(submitBtn);
        showNotification(error.message || 'Login failed', 'error');
    }
});
document.getElementById('signup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fullName = document.getElementById('fullNameInput').value.trim();
    const username = document.getElementById('usernameInput').value.trim().toLowerCase();
    const email = document.getElementById('emailInput').value.trim();
    const phone = document.getElementById('phoneInput').value.trim();
    const password = document.getElementById('passwordInput').value;
    const submitBtn = e.target.querySelector('.continue-btn');
    if (!fullName || !username || !email || !phone || !password) {
        showNotification('Please fill in all fields', 'error');
        return;
    }
    if (username.length < 3) {
        showNotification('Username must be at least 3 characters', 'error');
        return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        showNotification('Username can only contain letters, numbers, and underscores', 'error');
        return;
    }
    if (password.length < 6) {
        showNotification('Password must be at least 6 characters', 'error');
        return;
    }
    const isAvailable = await checkUsernameAvailability(username);
    if (!isAvailable) {
        showNotification('Username is not available. Please choose another.', 'error');
        return;
    }
    showLoading(submitBtn);
    try {
        const { data, error } = await supabase.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    full_name: fullName,
                    phone: phone,
                }
            }
        });
        if (error) throw error;
        if (!data.user) {
            throw new Error('User creation failed');
        }
        let profilePictureUrl = null;
        if (selectedProfilePicture) {
            showNotification('Uploading profile picture...', 'success');
            profilePictureUrl = await uploadProfilePicture(selectedProfilePicture, data.user.id);
        }
        const { error: updateError } = await supabase
            .from('profiles')
            .update({ 
                username: username,
                profile_picture_url: profilePictureUrl,
                bio: 'Living life one message at a time ✨'
            })
            .eq('id', data.user.id);
        if (updateError) {
            console.error('Error updating profile:', updateError);
        }
        showNotification('Account created! Check your email to verify.', 'success');
        localStorage.setItem('nexusUser', JSON.stringify(data.user));
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 2000);
    } catch (error) {
        hideLoading(submitBtn);
        showNotification(error.message || 'Signup failed', 'error');
    }
});
document.getElementById('forgot-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = e.target.querySelector('input[type="email"]').value;
    const submitBtn = e.target.querySelector('.continue-btn');
    if (!email) {
        showNotification('Please enter your email address', 'error');
        return;
    }
    showLoading(submitBtn);
    try {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin + '/reset-password.html',
        });
        if (error) throw error;
        showNotification('Password reset link sent to ' + email, 'success');
        setTimeout(() => {
            hideLoading(submitBtn);
            backToLogin(e);
        }, 2000);
    } catch (error) {
        hideLoading(submitBtn);
        showNotification(error.message || 'Failed to send reset link', 'error');
    }
});
document.querySelectorAll('.social-btn').forEach(btn => {
    btn.addEventListener('click', async function(e) {
        e.preventDefault();
        const provider = this.textContent.trim().toLowerCase();
        try {
            const { data, error } = await supabase.auth.signInWithOAuth({
                provider: provider === 'google' ? 'google' : 'apple',
                options: {
                    redirectTo: window.location.origin + '/dashboard.html'
                }
            });
            if (error) throw error;
        } catch (error) {
            showNotification(error.message || `${provider} login failed`, 'error');
        }
    });
});