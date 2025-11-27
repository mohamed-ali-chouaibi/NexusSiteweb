function getTranslation(key) {
    if (typeof t === 'function') {
        return t(key);
    }
    return null;
}
let canvas, ctx;
let originalImage;
let currentFilter = 'none';
let selectedMusic = null;
let isDrawing = false;
let drawColor = '#fff';
let isEraser = false;
let stickers = [];
let textElements = [];
window.addEventListener('load', () => {
    canvas = document.getElementById('storyCanvas');
    ctx = canvas.getContext('2d');
    clearOldStoryData();
    const imageData = localStorage.getItem('storyImageData');
    if (imageData && imageData.startsWith('data:image/')) {
        loadImage(imageData);
        localStorage.removeItem('storyImageData');
    } else {
        showImagePicker();
    }
    setupDrawing();
});
function clearOldStoryData() {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.includes('story')) {
            keysToRemove.push(key);
        }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
}
function showImagePicker() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                loadImage(event.target.result);
            };
            reader.readAsDataURL(file);
        } else {
            window.location.href = 'dashboard.html';
        }
    };
    input.click();
}
function loadImage(dataUrl) {
    const img = new Image();
    img.onload = () => {
        originalImage = img;
        const maxWidth = window.innerWidth * 0.9;
        const maxHeight = window.innerHeight * 0.6;
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
            height = (maxWidth / width) * height;
            width = maxWidth;
        }
        if (height > maxHeight) {
            width = (maxHeight / height) * width;
            height = maxHeight;
        }
        canvas.width = width;
        canvas.height = height;
        drawCanvas();
    };
    img.onerror = () => {
        showImagePicker();
    };
    img.src = dataUrl;
}
function drawCanvas() {
    if (!originalImage) {
        showCanvasPlaceholder();
        return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.filter = getFilterCSS();
    ctx.drawImage(originalImage, 0, 0, canvas.width, canvas.height);
    ctx.filter = 'none';
    stickers.forEach(sticker => {
        ctx.font = `${sticker.size}px Arial`;
        ctx.fillText(sticker.emoji, sticker.x, sticker.y);
    });
}
function showCanvasPlaceholder() {
    canvas.width = window.innerWidth * 0.8;
    canvas.height = window.innerHeight * 0.5;
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#666';
    ctx.font = '24px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Tap to select an image', canvas.width / 2, canvas.height / 2);
    canvas.style.cursor = 'pointer';
    canvas.onclick = showImagePicker;
}
function getFilterCSS() {
    switch (currentFilter) {
        case 'grayscale':
            return 'grayscale(100%)';
        case 'sepia':
            return 'sepia(100%)';
        case 'brightness':
            return 'brightness(1.3)';
        case 'contrast':
            return 'contrast(1.5)';
        case 'saturate':
            return 'saturate(2)';
        default:
            return 'none';
    }
}
function addText() {
    const textOverlay = document.getElementById('textOverlay');
    textOverlay.style.display = 'block';
    textOverlay.focus();
    makeDraggable(textOverlay);
}
function makeDraggable(element) {
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
    element.onmousedown = dragMouseDown;
    element.ontouchstart = dragMouseDown;
    function dragMouseDown(e) {
        e = e || window.event;
        e.preventDefault();
        pos3 = e.clientX || e.touches[0].clientX;
        pos4 = e.clientY || e.touches[0].clientY;
        document.onmouseup = closeDragElement;
        document.ontouchend = closeDragElement;
        document.onmousemove = elementDrag;
        document.ontouchmove = elementDrag;
    }
    function elementDrag(e) {
        e = e || window.event;
        e.preventDefault();
        pos1 = pos3 - (e.clientX || e.touches[0].clientX);
        pos2 = pos4 - (e.clientY || e.touches[0].clientY);
        pos3 = e.clientX || e.touches[0].clientX;
        pos4 = e.clientY || e.touches[0].clientY;
        element.style.top = (element.offsetTop - pos2) + "px";
        element.style.left = (element.offsetLeft - pos1) + "px";
    }
    function closeDragElement() {
        document.onmouseup = null;
        document.ontouchend = null;
        document.onmousemove = null;
        document.ontouchmove = null;
    }
}
function openStickers() {
    openPanel('stickersPanel');
}
function openMusic() {
    openPanel('musicPanel');
}
function openFilters() {
    openPanel('filtersPanel');
}
function openDraw() {
    openPanel('drawPanel');
    enableDrawing();
}
function openPanel(panelId) {
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    document.getElementById(panelId).classList.add('active');
}
function closePanel(panelId) {
    document.getElementById(panelId).classList.remove('active');
    if (panelId === 'drawPanel') {
        disableDrawing();
    }
}
function addSticker(emoji) {
    const sticker = {
        emoji: emoji,
        x: canvas.width / 2,
        y: canvas.height / 2,
        size: 60
    };
    stickers.push(sticker);
    drawCanvas();
    closePanel('stickersPanel');
}
function selectMusic(title, artist) {
    selectedMusic = { title, artist };
    const badge = document.getElementById('musicBadge');
    const badgeText = document.getElementById('musicBadgeText');
    badgeText.textContent = `${title} - ${artist}`;
    badge.style.display = 'flex';
    closePanel('musicPanel');
}
function removeMusic() {
    selectedMusic = null;
    document.getElementById('musicBadge').style.display = 'none';
}
function applyFilter(filter) {
    currentFilter = filter;
    drawCanvas();
    closePanel('filtersPanel');
}
function setupDrawing() {
    canvas.addEventListener('mousedown', startDrawing);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDrawing);
    canvas.addEventListener('mouseout', stopDrawing);
    canvas.addEventListener('touchstart', startDrawing);
    canvas.addEventListener('touchmove', draw);
    canvas.addEventListener('touchend', stopDrawing);
}
function enableDrawing() {
    canvas.style.cursor = 'crosshair';
}
function disableDrawing() {
    canvas.style.cursor = 'default';
    isDrawing = false;
}
function startDrawing(e) {
    if (!document.getElementById('drawPanel').classList.contains('active')) return;
    isDrawing = true;
    const pos = getMousePos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
}
function draw(e) {
    if (!isDrawing) return;
    const pos = getMousePos(e);
    ctx.lineWidth = isEraser ? 20 : 5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = isEraser ? '#000' : drawColor;
    ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
}
function stopDrawing() {
    isDrawing = false;
}
function getMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX || (e.touches && e.touches[0].clientX);
    const clientY = e.clientY || (e.touches && e.touches[0].clientY);
    return {
        x: (clientX - rect.left) * (canvas.width / rect.width),
        y: (clientY - rect.top) * (canvas.height / rect.height)
    };
}
function setDrawColor(color) {
    drawColor = color;
    isEraser = false;
    document.querySelectorAll('.color-item').forEach(item => {
        item.classList.remove('active');
    });
    event.target.classList.add('active');
}
function toggleEraser() {
    isEraser = !isEraser;
    event.target.style.background = isEraser ? '#10B981' : 'rgba(255, 255, 255, 0.1)';
}
function clearDrawing() {
    drawCanvas();
}
async function postStory() {
    try {
        console.log('🚀 Starting postStory function...');
        let attempts = 0;
        while (!window.supabaseClient && attempts < 50) {
            console.log('⏳ Waiting for Supabase client...', attempts);
            await new Promise(resolve => setTimeout(resolve, 100));
            attempts++;
        }
        if (!window.supabaseClient) {
            throw new Error('Supabase client not available after 5 seconds');
        }
        console.log('✅ Supabase client ready');
        const { data: { session }, error: sessionError } = await window.supabaseClient.auth.getSession();
        if (sessionError) {
            console.error('❌ Session error:', sessionError);
            throw sessionError;
        }
        if (!session) {
            console.log('❌ No session found');
            alert(getTranslation('storyEditor.pleaseLoginFirst') || 'Please login first');
            window.location.href = 'auth.html';
            return;
        }
        console.log('✅ User authenticated:', session.user.id);
        showLoading(getTranslation('storyEditor.postingStory') || 'Posting story...');
        if (!canvas || !originalImage) {
            throw new Error(getTranslation('storyEditor.noImageToPost') || 'No image to post');
        }
        console.log('📸 Canvas ready, size:', canvas.width, 'x', canvas.height);
        const textOverlay = document.getElementById('textOverlay');
        if (textOverlay && textOverlay.style.display !== 'none' && textOverlay.textContent.trim() !== 'Tap to type...') {
            console.log('📝 Adding text overlay:', textOverlay.textContent);
            const text = textOverlay.textContent;
            const rect = textOverlay.getBoundingClientRect();
            const canvasRect = canvas.getBoundingClientRect();
            ctx.font = 'bold 32px Arial';
            ctx.fillStyle = '#fff';
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 3;
            ctx.textAlign = 'center';
            const x = ((rect.left + rect.width / 2) - canvasRect.left) * (canvas.width / canvasRect.width);
            const y = ((rect.top + rect.height / 2) - canvasRect.top) * (canvas.height / canvasRect.height);
            ctx.strokeText(text, x, y);
            ctx.fillText(text, x, y);
        }
        console.log('🔄 Converting canvas to blob...');
        canvas.toBlob(async (blob) => {
            try {
                if (!blob) {
                    throw new Error(getTranslation('storyEditor.failedToCreateImageBlob') || 'Failed to create image blob');
                }
                console.log('✅ Blob created, size:', blob.size, 'bytes');
                const fileName = `${session.user.id}/${Date.now()}.png`;
                console.log('📤 Uploading to stories bucket:', fileName);
                const { data: uploadData, error: uploadError } = await window.supabaseClient.storage
                    .from('stories')
                    .upload(fileName, blob, {
                        cacheControl: '3600',
                        upsert: false
                    });
                if (uploadError) {
                    console.error('❌ Upload error:', uploadError);
                    if (uploadError.message.includes('not found') || uploadError.message.includes('bucket')) {
                        throw new Error('Stories storage bucket not found. Please create a "stories" bucket in Supabase Storage.');
                    }
                    throw uploadError;
                }
                console.log('✅ Upload successful:', uploadData);
                const { data: urlData } = window.supabaseClient.storage
                    .from('stories')
                    .getPublicUrl(fileName);
                console.log('🔗 Public URL:', urlData.publicUrl);
                const storyData = {
                    user_id: session.user.id,
                    media_url: urlData.publicUrl,
                    media_type: 'image'
                };
                if (selectedMusic) {
                    storyData.music_title = selectedMusic.title;
                    storyData.music_artist = selectedMusic.artist;
                    console.log('🎵 Adding music:', selectedMusic);
                }
                console.log('💾 Inserting story into database:', storyData);
                const { data: insertData, error: insertError } = await window.supabaseClient
                    .from('stories')
                    .insert([storyData])
                    .select();
                if (insertError) {
                    console.error('❌ Database insert error:', insertError);
                    if (insertError.message.includes('not found') || insertError.message.includes('table')) {
                        throw new Error(getTranslation('storyEditor.storiesTableNotFound') || 'Stories table not found. Please create a "stories" table in your Supabase database.');
                    }
                    throw insertError;
                }
                console.log('✅ Story inserted successfully:', insertData);
                console.log('📢 Sending notifications to friends...');
                await sendStoryNotifications(session.user.id);
                hideLoading();
                showNotification(getTranslation('storyEditor.storyPostedSuccessfully') || '✅ Story posted successfully!');
                setTimeout(() => {
                    window.location.href = 'dashboard.html';
                }, 1000);
            } catch (innerError) {
                console.error('❌ Inner error:', innerError);
                hideLoading();
                alert((getTranslation('storyEditor.failedToPostStory') || 'Failed to post story: ') + innerError.message);
            }
        }, 'image/png', 0.9);
    } catch (error) {
        console.error('❌ Error posting story:', error);
        hideLoading();
        alert((getTranslation('storyEditor.failedToPostStory') || 'Failed to post story: ') + error.message);
    }
}
function showNotification(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(16, 185, 129, 0.9);
        color: white;
        padding: 16px 32px;
        border-radius: 12px;
        font-size: 16px;
        font-weight: 600;
        z-index: 20000;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    setTimeout(() => {
        notification.remove();
    }, 3000);
}
function cancelStory() {
    if (confirm(getTranslation('storyEditor.discardThisStory') || 'Discard this story?')) {
        window.location.href = 'dashboard.html';
    }
}
function showLoading(message) {
    const loading = document.createElement('div');
    loading.id = 'loadingIndicator';
    loading.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
    `;
    loading.innerHTML = `
        <div style="text-align: center; color: white;">
            <div style="font-size: 48px; margin-bottom: 16px;">⏳</div>
            <div style="font-size: 18px; font-weight: 600;">${message}</div>
        </div>
    `;
    document.body.appendChild(loading);
}
function hideLoading() {
    const loading = document.getElementById('loadingIndicator');
    if (loading) loading.remove();
}
async function sendStoryNotifications(userId) {
    try {
        const { data: friendships } = await window.supabaseClient
            .from('friendships')
            .select('friend_id, user_id')
            .or(`user_id.eq.${userId},friend_id.eq.${userId}`)
            .eq('status', 'accepted');
        if (!friendships || friendships.length === 0) return;
        const friendIds = [...new Set(friendships.map(f => 
            f.user_id === userId ? f.friend_id : f.user_id
        ))];
        console.log('Sending story notifications to', friendIds.length, 'friends');
        for (const friendId of friendIds) {
            try {
                const { data: myConvs } = await window.supabaseClient
                    .from('conversation_participants')
                    .select('conversation_id')
                    .eq('user_id', userId);
                if (!myConvs) continue;
                let conversationId = null;
                for (const conv of myConvs) {
                    const { data: participants } = await window.supabaseClient
                        .from('conversation_participants')
                        .select('user_id')
                        .eq('conversation_id', conv.conversation_id);
                    const userIds = participants.map(p => p.user_id);
                    if (userIds.length === 2 && userIds.includes(friendId)) {
                        conversationId = conv.conversation_id;
                        break;
                    }
                }
                if (!conversationId) continue;
                await window.supabaseClient
                    .from('messages')
                    .insert([{
                        conversation_id: conversationId,
                        sender_id: userId,
                        content: getTranslation('storyEditor.postedNewStory') || '📖 Posted a new story',
                        message_type: 'story_notification'
                    }]);
            } catch (error) {
                console.error('Error sending notification to friend:', error);
            }
        }
        console.log('✅ Story notifications sent');
    } catch (error) {
        console.error('Error sending story notifications:', error);
    }
}