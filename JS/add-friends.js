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
    .empty-state {
        text-align: center;
        padding: 40px;
        color: #64748B;
        font-size: 15px;
    }
    .no-results {
        text-align: center;
        padding: 40px;
        color: #64748B;
        animation: fadeInUp 0.4s ease;
    }
`;
document.head.appendChild(style);
let searchTimeout;
async function searchUsers(searchTerm) {
    const searchResults = document.getElementById('searchResults');
    if (!searchTerm || searchTerm.length < 2) {
        searchResults.innerHTML = '<div class="empty-state"><p>🔍 Search for friends by name, username, or email</p></div>';
        return;
    }
    searchResults.style.opacity = '0.5';
    searchResults.innerHTML = '<div class="empty-state"><p>Searching...</p></div>';
    try {
        const { data: sentRequests } = await supabase
            .from('friendships')
            .select('friend_id')
            .eq('user_id', currentUser.id);
        const { data: receivedRequests } = await supabase
            .from('friendships')
            .select('user_id')
            .eq('friend_id', currentUser.id);
        const excludeIds = [
            ...(sentRequests || []).map(f => f.friend_id),
            ...(receivedRequests || []).map(f => f.user_id),
            currentUser.id
        ];
        const { data, error } = await supabase
            .from('profiles')
            .select('*')
            .or(`full_name.ilike.%${searchTerm}%,username.ilike.%${searchTerm}%,phone.ilike.%${searchTerm}%`)
            .not('id', 'in', `(${excludeIds.join(',')})`)
            .limit(10);
        if (error) throw error;
        searchResults.style.opacity = '1';
        if (!data || data.length === 0) {
            searchResults.innerHTML = '<div class="no-results">😔 No users found. Try a different search term.</div>';
            return;
        }
        displayUsers(data);
    } catch (error) {
        console.error('Search error:', error);
        searchResults.style.opacity = '1';
        searchResults.innerHTML = '<div class="no-results">❌ Error searching users</div>';
    }
}
function displayUsers(users) {
    const searchResults = document.getElementById('searchResults');
    searchResults.innerHTML = users.map((user, index) => {
        const initials = user.full_name
            ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
            : user.username ? user.username.substring(0, 2).toUpperCase() : 'U';
        const colors = ['#3B82F6', '#EC4899', '#8B5CF6', '#F59E0B', '#10B981'];
        const randomColor = colors[Math.floor(Math.random() * colors.length)];
        const avatarUrl = user.profile_picture_url || 
            `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='50' height='50' viewBox='0 0 50 50'%3E%3Ccircle cx='25' cy='25' r='25' fill='${randomColor.replace('#', '%23')}'/%3E%3Ctext x='25' y='32' font-size='20' fill='white' text-anchor='middle' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E`;
        return `
            <div class="user-result-card" style="animation: fadeInUp 0.4s ease ${index * 0.1}s both;">
                <img src="${avatarUrl}" alt="Avatar" class="result-avatar">
                <div class="result-info">
                    <h4 class="result-name">${user.full_name || user.username || 'User'}</h4>
                    <p class="result-meta">@${user.username || 'unknown'}</p>
                    <div class="result-interests">${user.bio || 'No bio yet'}</div>
                </div>
                <button class="send-request-btn" data-user-id="${user.id}">➕ Send Request</button>
            </div>
        `;
    }).join('');
    attachSendRequestListeners();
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
        showNotification('Friend request sent! 🎉', 'success');
        return true;
    } catch (error) {
        console.error('Error sending friend request:', error);
        showNotification(error.message || 'Failed to send request', 'error');
        return false;
    }
}
function attachSendRequestListeners() {
    const sendRequestBtns = document.querySelectorAll('.send-request-btn');
    sendRequestBtns.forEach(btn => {
        btn.addEventListener('click', async function() {
            const friendId = this.getAttribute('data-user-id');
            if (!friendId) return;
            const originalText = this.textContent;
            this.disabled = true;
            this.textContent = 'Sending...';
            const success = await sendFriendRequest(friendId);
            if (success) {
                this.textContent = '✓ Request Sent!';
                this.style.background = 'linear-gradient(135deg, #059669, #047857)';
            } else {
                this.textContent = originalText;
                this.disabled = false;
            }
        });
    });
}
const mainSearch = document.getElementById('mainSearch');
if (mainSearch) {
    mainSearch.addEventListener('input', (e) => {
        const searchTerm = e.target.value.trim();
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            searchUsers(searchTerm);
        }, 500);
    });
}
function switchMethod(method) {
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => tab.classList.remove('active'));
    event.target.classList.add('active');
    const contents = document.querySelectorAll('.method-content');
    contents.forEach(content => content.classList.remove('active'));
    document.getElementById(method + '-method').classList.add('active');
}
const platformBtns = document.querySelectorAll('.platform-btn');
platformBtns.forEach(btn => {
    btn.addEventListener('click', function() {
        const platform = this.querySelector('.platform-name').textContent;
        showNotification(`${platform} integration coming soon!`, 'success');
    });
});
const importBtn = document.querySelector('.import-btn');
if (importBtn) {
    importBtn.addEventListener('click', () => {
        showNotification('Contact import coming soon!', 'success');
    });
}
let qrStream = null;
let scanningActive = false;
function createFallbackQR(userData) {
    const canvas = document.getElementById('qrCanvas');
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 200, 200);
    ctx.strokeStyle = '#1F2937';
    ctx.lineWidth = 3;
    ctx.strokeRect(5, 5, 190, 190);
    const cornerSize = 30;
    const positions = [[15, 15], [155, 15], [15, 155]];
    ctx.fillStyle = '#1F2937';
    positions.forEach(([x, y]) => {
        ctx.fillRect(x, y, cornerSize, cornerSize);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x + 6, y + 6, cornerSize - 12, cornerSize - 12);
        ctx.fillStyle = '#1F2937';
        ctx.fillRect(x + 12, y + 12, cornerSize - 24, cornerSize - 24);
    });
    ctx.fillStyle = '#1F2937';
    for (let i = 0; i < 10; i++) {
        for (let j = 0; j < 10; j++) {
            if ((i < 4 && j < 4) || (i > 6 && j < 4) || (i < 4 && j > 6)) continue;
            if (Math.random() > 0.5) {
                ctx.fillRect(60 + i * 8, 60 + j * 8, 6, 6);
            }
        }
    }
    ctx.fillStyle = '#1F2937';
    ctx.font = 'bold 10px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('NEXUS QR CODE', 100, 185);
    ctx.font = '8px Arial';
    ctx.fillText(userData.username || 'User Profile', 100, 195);
}
async function generateUserQRWithAPI(userData) {
    const canvas = document.getElementById('qrCanvas');
    const ctx = canvas.getContext('2d');
    try {
        const qrData = JSON.stringify(userData);
        const encodedData = encodeURIComponent(qrData);
        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodedData}&format=png&bgcolor=FFFFFF&color=1F2937`;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        return new Promise((resolve, reject) => {
            img.onload = () => {
                ctx.clearRect(0, 0, 200, 200);
                ctx.drawImage(img, 0, 0, 200, 200);
                console.log('QR code generated successfully with API');
                resolve();
            };
            img.onerror = () => {
                console.error('Failed to load QR code from API');
                reject(new Error('API failed'));
            };
            img.src = qrUrl;
        });
    } catch (error) {
        throw error;
    }
}
async function generateUserQR() {
    try {
        console.log('Generating QR code for user:', currentUser);
        const canvas = document.getElementById('qrCanvas');
        if (!canvas) {
            console.error('QR Canvas not found');
            return;
        }
        if (!currentUser) {
            console.error('No current user');
            return;
        }
        const userData = {
            type: 'nexus_user',
            userId: currentUser.id,
            username: currentUser.user_metadata?.username || currentUser.email,
            timestamp: Date.now()
        };
        console.log('QR Data:', userData);
        try {
            await generateUserQRWithAPI(userData);
        } catch (apiError) {
            console.warn('API QR generation failed, trying libraries:', apiError);
            try {
                if (typeof QRious !== 'undefined') {
                    console.log('Using QRious library');
                    const qr = new QRious({
                        element: canvas,
                        value: JSON.stringify(userData),
                        size: 200,
                        foreground: '#1F2937',
                        background: '#FFFFFF'
                    });
                    console.log('QR code generated successfully with QRious');
                } else if (typeof window.QRCode !== 'undefined') {
                    console.log('Using window.QRCode library');
                    await window.QRCode.toCanvas(canvas, JSON.stringify(userData), {
                        width: 200,
                        margin: 2,
                        color: {
                            dark: '#1F2937',
                            light: '#FFFFFF'
                        }
                    });
                    console.log('QR code generated successfully with QRCode library');
                } else {
                    throw new Error('No QR libraries available');
                }
            } catch (libraryError) {
                console.warn('All methods failed, using visual fallback:', libraryError);
                createFallbackQR(userData);
                showNotification('QR Code generated (visual mode)', 'success');
            }
        }
        const placeholder = document.getElementById('qrPlaceholder');
        if (placeholder) {
            placeholder.style.display = 'none';
        }
        canvas.style.display = 'block';
    } catch (error) {
        console.error('Error generating QR code:', error);
        showNotification('Failed to generate QR code: ' + error.message, 'error');
    }
}
function downloadQR() {
    try {
        const canvas = document.getElementById('qrCanvas');
        const link = document.createElement('a');
        link.download = 'nexus-qr-code.png';
        link.href = canvas.toDataURL();
        link.click();
        showNotification('QR code downloaded! 📥', 'success');
    } catch (error) {
        console.error('Error downloading QR code:', error);
        showNotification('Failed to download QR code', 'error');
    }
}
async function shareQR() {
    try {
        const canvas = document.getElementById('qrCanvas');
        if (navigator.share && navigator.canShare) {
            canvas.toBlob(async (blob) => {
                const file = new File([blob], 'nexus-qr-code.png', { type: 'image/png' });
                if (navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        title: 'Connect with me on Nexus',
                        text: 'Scan this QR code to add me as a friend on Nexus!',
                        files: [file]
                    });
                } else {
                    await navigator.clipboard.write([
                        new ClipboardItem({ 'image/png': blob })
                    ]);
                    showNotification('QR code copied to clipboard! 📋', 'success');
                }
            });
        } else {
            const dataUrl = canvas.toDataURL();
            await navigator.clipboard.writeText(dataUrl);
            showNotification('QR code data copied to clipboard! 📋', 'success');
        }
    } catch (error) {
        console.error('Error sharing QR code:', error);
        showNotification('Failed to share QR code', 'error');
    }
}
async function scanQR() {
    const modal = document.getElementById('qrScannerModal');
    const video = document.getElementById('qrVideo');
    try {
        qrStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' }
        });
        video.srcObject = qrStream;
        modal.style.display = 'flex';
        scanningActive = true;
        startQRScanning();
    } catch (error) {
        console.error('Error accessing camera:', error);
        showNotification('Camera access denied or not available', 'error');
    }
}
function startQRScanning() {
    const video = document.getElementById('qrVideo');
    const canvas = document.getElementById('qrScanCanvas');
    const context = canvas.getContext('2d');
    function scan() {
        if (!scanningActive) return;
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height);
            if (code) {
                handleQRCodeDetected(code.data);
                return;
            }
        }
        requestAnimationFrame(scan);
    }
    scan();
}
async function handleQRCodeDetected(qrData) {
    try {
        const userData = JSON.parse(qrData);
        if (userData.type === 'nexus_user' && userData.userId) {
            closeScannerModal();
            if (userData.userId === currentUser.id) {
                showNotification("That's your own QR code! 😄", 'error');
                return;
            }
            const success = await sendFriendRequest(userData.userId);
            if (success) {
                showNotification(`Friend request sent to ${userData.username}! 🎉`, 'success');
            }
        } else {
            showNotification('Invalid Nexus QR code', 'error');
        }
    } catch (error) {
        console.error('Error processing QR code:', error);
        showNotification('Invalid QR code format', 'error');
    }
}
function closeScannerModal() {
    const modal = document.getElementById('qrScannerModal');
    scanningActive = false;
    if (qrStream) {
        qrStream.getTracks().forEach(track => track.stop());
        qrStream = null;
    }
    modal.style.display = 'none';
}
const exploreBtns = document.querySelectorAll('.explore-btn');
exploreBtns.forEach(btn => {
    btn.addEventListener('click', function() {
        const category = this.closest('.proof-card').querySelector('.proof-title').textContent;
        showNotification(`${category} feature coming soon!`, 'success');
    });
});
function checkQRLibraries() {
    const available = [];
    if (typeof QRious !== 'undefined') available.push('QRious');
    if (typeof window.QRCode !== 'undefined') available.push('QRCode');
    if (typeof QRCode !== 'undefined') available.push('QRCode-global');
    console.log('Available QR libraries:', available);
    return available.length > 0;
}
async function testQRCode() {
    try {
        console.log('Testing QR Code library...');
        await loadQRCodeLibrary();
        console.log('QRCode available:', typeof QRCode !== 'undefined');
        if (typeof QRCode !== 'undefined') {
            const canvas = document.getElementById('qrCanvas');
            if (canvas) {
                QRCode.toCanvas(canvas, 'Hello World', function (error) {
                    if (error) {
                        console.error('QR Test failed:', error);
                    } else {
                        console.log('QR Test successful!');
                    }
                });
            }
        }
    } catch (error) {
        console.error('QR Code library test failed:', error);
        showNotification('Failed to load QR Code library', 'error');
    }
}
async function init() {
    console.log('Initializing add-friends page...');
    const user = await checkAuth();
    if (!user) return;
    currentUser = user;
    console.log('Current user set:', currentUser);
    try {
        await generateUserQR();
    } catch (error) {
        console.error('Failed to generate QR code during init:', error);
    }
}
init();