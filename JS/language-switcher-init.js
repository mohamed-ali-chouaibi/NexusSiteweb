function getTranslation(key) {
    if (typeof t === 'function') {
        return t(key);
    }
    return null;
}
function initLanguageSwitcher() {
    const switcherHTML = `
        <div class="language-switcher">
            <button class="language-btn" id="languageBtn" title="${getTranslation('languageSwitcher.changeLanguage') || 'Change Language'}">
                🌐
            </button>
            <div class="language-menu" id="languageMenu">
                <button class="language-option" data-lang="en">
                    <span class="language-flag">🇬🇧</span>
                    <span class="language-name">English</span>
                </button>
                <button class="language-option" data-lang="fr">
                    <span class="language-flag">🇫🇷</span>
                    <span class="language-name">Français</span>
                </button>
                <button class="language-option" data-lang="ar">
                    <span class="language-flag">🇸🇦</span>
                    <span class="language-name">العربية</span>
                </button>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', switcherHTML);
    const languageBtn = document.getElementById('languageBtn');
    const languageMenu = document.getElementById('languageMenu');
    const languageOptions = document.querySelectorAll('.language-option');
    languageBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        languageMenu.classList.toggle('active');
    });
    document.addEventListener('click', () => {
        languageMenu.classList.remove('active');
    });
    languageMenu.addEventListener('click', (e) => {
        e.stopPropagation();
    });
    languageOptions.forEach(option => {
        const lang = option.getAttribute('data-lang');
        if (lang === currentLanguage) {
            option.classList.add('active');
        }
        option.addEventListener('click', () => {
            changeLanguage(lang);
            languageOptions.forEach(opt => opt.classList.remove('active'));
            option.classList.add('active');
            languageMenu.classList.remove('active');
            setTimeout(() => location.reload(), 500);
        });
    });
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLanguageSwitcher);
} else {
    initLanguageSwitcher();
}