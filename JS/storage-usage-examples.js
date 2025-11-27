const SUPABASE_URL = 'https://dekrjkvtoftwmzpceynd.supabase.co';
const SUPABASE_ANON_KEY = 'your-anon-key';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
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
        const { error: updateError } = await supabase
            .from('profiles')
            .update({ profile_picture_url: urlData.publicUrl })
            .eq('id', userId);
        if (updateError) throw updateError;
        return urlData.publicUrl;
    } catch (error) {
        console.error('Error uploading profile picture:', error);
        throw error;
    }
}
async function uploadCoverPhoto(file, userId) {
    try {
        const fileExt = file.name.split('.').pop();
        const fileName = `cover_${Date.now()}.${fileExt}`;
        const filePath = `${userId}/${fileName}`;
        const { data, error } = await supabase.storage
            .from('cover-photos')
            .upload(filePath, file);
        if (error) throw error;
        const { data: urlData } = supabase.storage
            .from('cover-photos')
            .getPublicUrl(filePath);
        const { error: updateError } = await supabase
            .from('profiles')
            .update({ cover_photo_url: urlData.publicUrl })
            .eq('id', userId);
        if (updateError) throw updateError;
        return urlData.publicUrl;
    } catch (error) {
        console.error('Error uploading cover photo:', error);
        throw error;
    }
}
async function uploadMessageMedia(file, userId, conversationId) {
    try {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}_${file.name}`;
        const filePath = `${userId}/${fileName}`;
        const { data, error } = await supabase.storage
            .from('message-media')
            .upload(filePath, file);
        if (error) throw error;
        const { data: urlData } = supabase.storage
            .from('message-media')
            .getPublicUrl(filePath);
        let messageType = 'file';
        if (file.type.startsWith('image/')) messageType = 'image';
        else if (file.type.startsWith('video/')) messageType = 'video';
        const { data: message, error: messageError } = await supabase
            .from('messages')
            .insert({
                conversation_id: conversationId,
                sender_id: userId,
                message_type: messageType,
                media_url: urlData.publicUrl,
                content: file.name
            })
            .select()
            .single();
        if (messageError) throw messageError;
        return message;
    } catch (error) {
        console.error('Error uploading message media:', error);
        throw error;
    }
}
async function uploadStory(file, userId, caption = '') {
    try {
        const fileExt = file.name.split('.').pop();
        const fileName = `story_${Date.now()}.${fileExt}`;
        const filePath = `${userId}/${fileName}`;
        const { data, error } = await supabase.storage
            .from('stories')
            .upload(filePath, file);
        if (error) throw error;
        const { data: urlData } = supabase.storage
            .from('stories')
            .getPublicUrl(filePath);
        const mediaType = file.type.startsWith('video/') ? 'video' : 'image';
        const { data: story, error: storyError } = await supabase
            .from('stories')
            .insert({
                user_id: userId,
                media_url: urlData.publicUrl,
                media_type: mediaType,
                caption: caption
            })
            .select()
            .single();
        if (storyError) throw storyError;
        return story;
    } catch (error) {
        console.error('Error uploading story:', error);
        throw error;
    }
}
async function deleteFile(bucket, filePath) {
    try {
        const { error } = await supabase.storage
            .from(bucket)
            .remove([filePath]);
        if (error) throw error;
        return true;
    } catch (error) {
        console.error('Error deleting file:', error);
        throw error;
    }
}
async function getSignedUrl(bucket, filePath, expiresIn = 3600) {
    try {
        const { data, error } = await supabase.storage
            .from(bucket)
            .createSignedUrl(filePath, expiresIn);
        if (error) throw error;
        return data.signedUrl;
    } catch (error) {
        console.error('Error getting signed URL:', error);
        throw error;
    }
}
async function listUserFiles(bucket, userId) {
    try {
        const { data, error } = await supabase.storage
            .from(bucket)
            .list(userId, {
                limit: 100,
                offset: 0,
                sortBy: { column: 'created_at', order: 'desc' }
            });
        if (error) throw error;
        return data;
    } catch (error) {
        console.error('Error listing files:', error);
        throw error;
    }
}
async function uploadWithProgress(file, bucket, filePath, onProgress) {
    try {
        const { data, error } = await supabase.storage
            .from(bucket)
            .upload(filePath, file, {
                cacheControl: '3600',
                upsert: false,
                onUploadProgress: (progress) => {
                    const percent = (progress.loaded / progress.total) * 100;
                    if (onProgress) onProgress(percent);
                }
            });
        if (error) throw error;
        return data;
    } catch (error) {
        console.error('Error uploading with progress:', error);
        throw error;
    }
}
export {
    uploadProfilePicture,
    uploadCoverPhoto,
    uploadMessageMedia,
    uploadStory,
    deleteFile,
    getSignedUrl,
    listUserFiles,
    uploadWithProgress
};