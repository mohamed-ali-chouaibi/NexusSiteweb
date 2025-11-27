window.storyActions = {
    async toggleLike(storyId, likeBtn, likeIcon, likeText, likeCountDiv, likeCountText) {
        try {
            if (!window.supabaseClient) return;
            const { data: { session } } = await window.supabaseClient.auth.getSession();
            if (!session) return;
            const { data: existingLike } = await window.supabaseClient
                .from('story_reactions')
                .select('id, story:stories(user_id)')
                .eq('story_id', storyId)
                .eq('user_id', session.user.id)
                .single();
            if (existingLike) {
                await window.supabaseClient
                    .from('story_reactions')
                    .delete()
                    .eq('id', existingLike.id);
                likeIcon.textContent = '🤍';
                likeText.textContent = 'Like';
                likeBtn.style.background = 'rgba(255, 255, 255, 0.2)';
            } else {
                const { data: newLike } = await window.supabaseClient
                    .from('story_reactions')
                    .insert([{
                        story_id: storyId,
                        user_id: session.user.id,
                        reaction_type: 'like'
                    }])
                    .select('story:stories(user_id)')
                    .single();
                likeIcon.textContent = '❤️';
                likeText.textContent = 'Liked';
                likeBtn.style.background = 'rgba(239, 68, 68, 0.3)';
                if (newLike && newLike.story && newLike.story.user_id !== session.user.id) {
                    await this.sendReactionNotification(newLike.story.user_id, session.user.id);
                }
            }
            await this.updateLikeCount(storyId, likeCountDiv, likeCountText);
        } catch (error) {
            console.error('Error toggling like:', error);
        }
    },
    async updateLikeCount(storyId, likeCountDiv, likeCountText) {
        try {
            const { count } = await window.supabaseClient
                .from('story_reactions')
                .select('*', { count: 'exact', head: true })
                .eq('story_id', storyId);
            if (count > 0) {
                likeCountText.textContent = count;
                likeCountDiv.style.display = 'block';
            } else {
                likeCountDiv.style.display = 'none';
            }
        } catch (error) {
            console.error('Error updating like count:', error);
        }
    },
    async checkLiked(storyId, likeBtn, likeIcon, likeText, likeCountDiv, likeCountText) {
        try {
            const { data: { session } } = await window.supabaseClient.auth.getSession();
            if (!session) return;
            const { data: existingLike } = await window.supabaseClient
                .from('story_reactions')
                .select('id')
                .eq('story_id', storyId)
                .eq('user_id', session.user.id)
                .single();
            if (existingLike) {
                likeIcon.textContent = '❤️';
                likeText.textContent = 'Liked';
                likeBtn.style.background = 'rgba(239, 68, 68, 0.3)';
            } else {
                likeIcon.textContent = '🤍';
                likeText.textContent = 'Like';
                likeBtn.style.background = 'rgba(255, 255, 255, 0.2)';
            }
            await this.updateLikeCount(storyId, likeCountDiv, likeCountText);
        } catch (error) {
            console.error('Error checking like:', error);
        }
    },
    async sendReactionNotification(storyOwnerId, currentUserId) {
        try {
            const { data: myConvs } = await window.supabaseClient
                .from('conversation_participants')
                .select('conversation_id')
                .eq('user_id', currentUserId);
            if (!myConvs) return;
            let conversationId = null;
            for (const conv of myConvs) {
                const { data: participants } = await window.supabaseClient
                    .from('conversation_participants')
                    .select('user_id')
                    .eq('conversation_id', conv.conversation_id);
                const userIds = participants.map(p => p.user_id);
                if (userIds.length === 2 && userIds.includes(storyOwnerId)) {
                    conversationId = conv.conversation_id;
                    break;
                }
            }
            if (!conversationId) return;
            await window.supabaseClient
                .from('messages')
                .insert([{
                    conversation_id: conversationId,
                    sender_id: currentUserId,
                    content: '❤️ Liked your story',
                    message_type: 'story_reaction'
                }]);
        } catch (error) {
            console.error('Error sending reaction notification:', error);
        }
    },
    async replyToStory(storyOwnerId, onSuccess) {
        try {
            const reply = prompt('Reply to this story:');
            if (!reply || !reply.trim()) return;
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
                if (userIds.length === 2 && userIds.includes(storyOwnerId)) {
                    conversationId = conv.conversation_id;
                    break;
                }
            }
            if (!conversationId) {
                alert('Could not find conversation');
                return;
            }
            await window.supabaseClient
                .from('messages')
                .insert([{
                    conversation_id: conversationId,
                    sender_id: session.user.id,
                    content: `📖 Replied to story: "${reply}"`,
                    message_type: 'story_reply'
                }]);
            alert('✅ Reply sent!');
            if (onSuccess) onSuccess();
        } catch (error) {
            console.error('Error replying to story:', error);
            alert('Failed to send reply');
        }
    }
};