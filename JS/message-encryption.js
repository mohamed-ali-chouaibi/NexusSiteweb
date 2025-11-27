class MessageEncryption {
    constructor() {
        this.algorithm = 'AES-GCM';
        this.keyLength = 256;
    }
    async generateConversationKey() {
        const key = await window.crypto.subtle.generateKey(
            {
                name: this.algorithm,
                length: this.keyLength
            },
            true, 
            ['encrypt', 'decrypt']
        );
        return key;
    }
    async exportKey(key) {
        const exported = await window.crypto.subtle.exportKey('jwk', key);
        return JSON.stringify(exported);
    }
    async importKey(keyData) {
        const keyObject = JSON.parse(keyData);
        return await window.crypto.subtle.importKey(
            'jwk',
            keyObject,
            {
                name: this.algorithm,
                length: this.keyLength
            },
            true,
            ['encrypt', 'decrypt']
        );
    }
    async getConversationKey(conversationId) {
        const keyMaterial = await this.deriveKeyFromConversationId(conversationId);
        return keyMaterial;
    }
    async deriveKeyFromConversationId(conversationId) {
        const encoder = new TextEncoder();
        const data = encoder.encode(`nexus_conversation_${conversationId}`);
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
        return await window.crypto.subtle.importKey(
            'raw',
            hashBuffer,
            {
                name: this.algorithm,
                length: this.keyLength
            },
            false,
            ['encrypt', 'decrypt']
        );
    }
    async encryptMessage(message, conversationId) {
        try {
            const key = await this.getConversationKey(conversationId);
            const iv = window.crypto.getRandomValues(new Uint8Array(12));
            const encoder = new TextEncoder();
            const data = encoder.encode(message);
            const encrypted = await window.crypto.subtle.encrypt(
                {
                    name: this.algorithm,
                    iv: iv
                },
                key,
                data
            );
            const combined = new Uint8Array(iv.length + encrypted.byteLength);
            combined.set(iv, 0);
            combined.set(new Uint8Array(encrypted), iv.length);
            return this.arrayBufferToBase64(combined);
        } catch (error) {
            console.error('Encryption error:', error);
            throw error;
        }
    }
    async decryptMessage(encryptedMessage, conversationId) {
        try {
            const key = await this.getConversationKey(conversationId);
            const combined = this.base64ToArrayBuffer(encryptedMessage);
            const iv = combined.slice(0, 12);
            const data = combined.slice(12);
            const decrypted = await window.crypto.subtle.decrypt(
                {
                    name: this.algorithm,
                    iv: iv
                },
                key,
                data
            );
            const decoder = new TextDecoder();
            return decoder.decode(decrypted);
        } catch (error) {
            console.error('Decryption error:', error);
            return '[Encrypted message - unable to decrypt]';
        }
    }
    arrayBufferToBase64(buffer) {
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
    }
    base64ToArrayBuffer(base64) {
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes;
    }
    clearConversationKey(conversationId) {
        const storageKey = `nexus_conv_key_${conversationId}`;
        localStorage.removeItem(storageKey);
    }
    isEncrypted(message) {
        try {
            if (!message || typeof message !== 'string') return false;
            return /^[A-Za-z0-9+/]+=*$/.test(message) && message.length > 50;
        } catch {
            return false;
        }
    }
}
window.messageEncryption = new MessageEncryption();
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MessageEncryption;
}