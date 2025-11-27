function getTranslation(key) {
    if (typeof t === 'function') {
        return t(key);
    }
    return null;
}
window.navigateWithAnimation = function(url) {
    document.body.classList.add('page-exit');
    setTimeout(() => window.location.href = url, 400);
};
window.switchTab = function(tabName) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    document.getElementById(tabName + '-content').classList.add('active');
};
function navigateWithAnimation(url) {
    window.navigateWithAnimation(url);
}
function switchTab(tabName) {
    window.switchTab(tabName);
}
const dndToggle = document.getElementById('dndToggle');
const dndSchedule = document.getElementById('dndSchedule');
if (dndToggle) {
    dndToggle.addEventListener('change', () => {
        dndSchedule.style.display = dndToggle.checked ? 'flex' : 'none';
    });
}
const supabase = window.supabaseClient;
let currentUser = null;
async function loadBlockedCount() {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        currentUser = session.user;
        const { data, error } = await supabase
            .from('friendships')
            .select('*')
            .eq('user_id', currentUser.id)
            .eq('status', 'blocked');
        if (error) throw error;
        const countEl = document.getElementById('blockedCount');
        if (countEl) {
            countEl.textContent = data ? data.length : 0;
        }
    } catch (error) {
        console.error('Error loading blocked count:', error);
    }
}
async function viewBlockedUsers() {
    try {
        if (!currentUser) {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                showNotification(getTranslation('settings.pleaseLoginFirst') || 'Please login first', 'error');
                return;
            }
            currentUser = session.user;
        }
        const { data, error } = await supabase
            .from('friendships')
            .select('*, friend:profiles!friendships_friend_id_fkey(*)')
            .eq('user_id', currentUser.id)
            .eq('status', 'blocked');
        if (error) throw error;
        if (!data || data.length === 0) {
            showNotification(getTranslation('settings.noBlockedUsers') || 'No blocked users', 'info');
            return;
        }
        const modal = document.createElement('div');
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.8);
            z-index: 10000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        `;
        modal.innerHTML = `
            <div style="
                background: white;
                border-radius: 16px;
                padding: 24px;
                max-width: 500px;
                width: 100%;
                max-height: 80vh;
                overflow-y: auto;
            ">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h2 style="margin: 0; font-size: 24px; color: #1E293B;">${getTranslation('settings.blockedUsers') || 'Blocked Users'}</h2>
                    <button onclick="this.closest('div').parentElement.parentElement.remove()" style="
                        background: none;
                        border: none;
                        font-size: 24px;
                        cursor: pointer;
                        color: #64748B;
                    ">✕</button>
                </div>
                <div id="blockedList"></div>
            </div>
        `;
        document.body.appendChild(modal);
        const list = document.getElementById('blockedList');
        data.forEach(item => {
            const user = item.friend;
            const userDiv = document.createElement('div');
            userDiv.style.cssText = `
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 12px;
                background: rgba(0, 0, 0, 0.03);
                border-radius: 12px;
                margin-bottom: 8px;
            `;
            const initials = user.full_name
                ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
                : 'U';
            userDiv.innerHTML = `
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="
                        width: 40px;
                        height: 40px;
                        border-radius: 50%;
                        background: linear-gradient(135deg, #EC4899, #A855F7);
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        color: white;
                        font-weight: 600;
                    ">${initials}</div>
                    <div>
                        <div style="font-weight: 600; color: #1E293B;">${user.full_name || 'User'}</div>
                        <div style="font-size: 12px; color: #64748B;">@${user.username || 'username'}</div>
                    </div>
                </div>
                <button onclick="unblockUser('${item.id}')" style="
                    padding: 8px 16px;
                    background: linear-gradient(135deg, #10B981, #059669);
                    color: white;
                    border: none;
                    border-radius: 8px;
                    cursor: pointer;
                    font-weight: 600;
                    font-size: 14px;
                ">Unblock</button>
            `;
            list.appendChild(userDiv);
        });
    } catch (error) {
        console.error('Error loading blocked users:', error);
        showNotification(getTranslation('settings.errorLoadingBlockedUsers') || 'Error loading blocked users', 'error');
    }
}
async function unblockUser(friendshipId) {
    const confirmModal = document.createElement('div');
    confirmModal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        z-index: 10002;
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
            <div style="font-size: 48px; margin-bottom: 16px;">🔓</div>
            <h3 style="margin: 0 0 8px 0; font-size: 20px; color: #1E293B;">${getTranslation('settings.unblockUser') || 'Unblock User?'}</h3>
            <p style="margin: 0 0 24px 0; color: #64748B; font-size: 14px;">${getTranslation('settings.unblockUserDesc') || 'This user will be able to send you messages and friend requests again.'}</p>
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
                ">${getTranslation('common.cancel') || 'Cancel'}</button>
                <button id="confirmUnblock" style="
                    flex: 1;
                    padding: 12px;
                    background: linear-gradient(135deg, #10B981, #059669);
                    border: none;
                    border-radius: 8px;
                    cursor: pointer;
                    font-weight: 600;
                    color: white;
                ">${getTranslation('settings.unblock') || 'Unblock'}</button>
            </div>
        </div>
    `;
    document.body.appendChild(confirmModal);
    document.getElementById('confirmUnblock').onclick = async () => {
        confirmModal.remove();
        try {
            const { error } = await supabase
                .from('friendships')
                .delete()
                .eq('id', friendshipId);
            if (error) throw error;
            showNotification(getTranslation('settings.userUnblockedSuccessfully') || 'User unblocked successfully', 'success');
            document.querySelector('div[style*="position: fixed"]')?.remove();
            await loadBlockedCount();
        } catch (error) {
            console.error('Error unblocking user:', error);
            showNotification(getTranslation('settings.errorUnblockingUser') || 'Error unblocking user', 'error');
        }
    };
}
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 16px 24px;
        background: ${type === 'error' ? 'linear-gradient(135deg, #EF4444, #DC2626)' : type === 'info' ? 'linear-gradient(135deg, #3B82F6, #2563EB)' : 'linear-gradient(135deg, #10B981, #059669)'};
        color: white;
        border-radius: 12px;
        font-weight: 600;
        z-index: 10001;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
        animation: slideIn 0.3s ease;
        display: flex;
        align-items: center;
        gap: 12px;
    `;
    const icon = type === 'error' ? '❌' : type === 'info' ? 'ℹ️' : '✅';
    notification.innerHTML = `<span style="font-size: 20px;">${icon}</span><span>${message}</span>`;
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
window.addEventListener('load', loadBlockedCount);
let currentLanguage = localStorage.getItem('nexus_language') || 'en';
function initLanguageSettings() {
    updateLanguageSelection(currentLanguage);
}
function updateLanguageSelection(lang) {
    document.querySelectorAll('.language-card').forEach(card => {
        card.classList.remove('active');
    });
    document.querySelectorAll('.language-check').forEach(check => {
        check.style.display = 'none';
    });
    const selectedCard = document.querySelector(`.language-card[data-lang="${lang}"]`);
    if (selectedCard) {
        selectedCard.classList.add('active');
    }
    const selectedCheck = document.getElementById(`check-${lang}`);
    if (selectedCheck) {
        selectedCheck.style.display = 'flex';
    }
}
function selectLanguage(lang) {
    if (lang === currentLanguage) {
        showNotification(getTranslation('settings.languageAlreadySelected') || 'This language is already selected', 'info');
        return;
    }
    const confirmModal = document.createElement('div');
    confirmModal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        z-index: 10002;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
    `;
    const languageNames = {
        'en': 'English',
        'fr': 'Français',
        'ar': 'العربية'
    };
    confirmModal.innerHTML = `
        <div style="
            background: white;
            border-radius: 16px;
            padding: 24px;
            max-width: 400px;
            width: 100%;
            text-align: center;
        ">
            <div style="font-size: 48px; margin-bottom: 16px;">🌐</div>
            <h3 style="margin: 0 0 8px 0; font-size: 20px; color: #1E293B;">${getTranslation('settings.changeLanguage') || 'Change Language?'}</h3>
            <p style="margin: 0 0 24px 0; color: #64748B; font-size: 14px;">
                ${getTranslation('settings.appWillSwitchTo') || 'The app will switch to'} <strong>${languageNames[lang]}</strong> ${getTranslation('settings.andReload') || 'and reload'}.
            </p>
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
                ">${getTranslation('common.cancel') || 'Cancel'}</button>
                <button id="confirmLanguageChange" style="
                    flex: 1;
                    padding: 12px;
                    background: linear-gradient(135deg, #667eea, #764ba2);
                    border: none;
                    border-radius: 8px;
                    cursor: pointer;
                    font-weight: 600;
                    color: white;
                ">${getTranslation('settings.change') || 'Change'}</button>
            </div>
        </div>
    `;
    document.body.appendChild(confirmModal);
    document.getElementById('confirmLanguageChange').onclick = () => {
        confirmModal.remove();
        localStorage.setItem('nexus_language', lang);
        currentLanguage = lang;
        document.documentElement.lang = lang;
        if (lang === 'ar') {
            document.documentElement.dir = 'rtl';
        } else {
            document.documentElement.dir = 'ltr';
        }
        showNotification(getTranslation('settings.languageChangedReloading') || 'Language changed! Reloading...', 'success');
        setTimeout(() => {
            window.location.reload();
        }, 1000);
    };
}
window.addEventListener('load', () => {
    initLanguageSettings();
});