// u7559u8a00u677fu529fu80fdu6a21u5757
document.addEventListener('DOMContentLoaded', function() {
    
    // u83b7u53d6DOMu5143u7d20
    const messageForm = document.getElementById('message-form');
    const messageList = document.getElementById('message-list');
    const messageNameInput = document.getElementById('message-name');
    const messageTextInput = document.getElementById('message-text');
    const savedMessage = document.getElementById('saved-message');
    
    
    // u5f53u524du6b63u5728u7f16u8f91u7684u7559u8a00ID
    let editingMessageId = null;
    
    // 先显示本地缓存，再从 Firebase 更新
    loadMessages();
    sharedList.load('messages')
        .then(loadMessages)
        .catch(error => console.error('从 Firebase 加载留言失败:', error));
    
    // u4eceLocalStorageu52a0u8f7du7528u6237u540du79f0
    if (localStorage.getItem('userName')) {
        messageNameInput.value = localStorage.getItem('userName');
    }
    
    // u63d0u4ea4u7559u8a00u8868u5355u4e8bu4ef6
    messageForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const name = messageNameInput.value.trim();
        const text = messageTextInput.value.trim();
        
        if (!name) {
            alert('请输入您的昵称');
            return;
        }
        
        if (!text) {
            alert('请输入留言内容');
            return;
        }
        
        // u4fdd u5b58u7528u6237u6635u79f0
        localStorage.setItem('userName', name);
        
        // 保存成功后才清空输入框并提示成功
        const submitButton = messageForm.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        try {
            if (editingMessageId) {
                const found = await updateMessage(editingMessageId, text);
                stopEdit();
                if (!found) {
                    alert('这条留言已被删除。内容已保留，再次点击发送可作为新留言发布。');
                    return;
                }
                showSavedMessage('留言更新成功！');
            } else {
                await saveMessage({
                    id: Date.now(),
                    author: name,
                    text: text,
                    time: new Date().toLocaleString(),
                    createdAt: Date.now()
                });
                showSavedMessage('留言发送成功！');
            }
            messageTextInput.value = '';
        } catch (error) {
            console.error('保存留言失败:', error);
            alert('留言保存失败，内容已保留。请检查网络或重新登录后再试。');
        } finally {
            submitButton.disabled = false;
        }
    });
    
    // 显示操作结果
    function showSavedMessage(text) {
        if (!savedMessage) return;
        savedMessage.textContent = text;
        savedMessage.style.opacity = 1;
        
        setTimeout(function() {
            savedMessage.style.opacity = 0;
        }, 2000);
    }
    
    // u52a0u8f7du6240u6709u7559u8a00
    function loadMessages() {
        
        // u6e05u7a7au7559u8a00u5217u8868
        if (messageList) {
            messageList.innerHTML = '';
        } else {
            console.error('u7559u8a00u5217u8868u5143u7d20u4e0du5b58u5728');
            return;
        }
        
        // u83b7u53d6u4fdd u5b58u7684u7559u8a00
        const messages = sharedList.cached('messages');
        
        if (messages.length === 0) {
            messageList.innerHTML = '';
            return;
        }
        
        // u6309u521bu5efau65f6u95f4u964du5e8fu6392u5e8f
        messages.sort((a, b) => b.createdAt - a.createdAt);
        
        // u663eu793au7559u8a00
        messages.forEach(function(message) {
            const messageElement = createMessageElement(message);
            messageList.appendChild(messageElement); // 按照排序顺序添加留言
        });
    }
    
    // u521bu5efau7559u8a00u5143u7d20
    function createMessageElement(message) {
        const messageElement = document.createElement('div');
        messageElement.className = 'message-item';
        messageElement.dataset.id = message.id;
        
        messageElement.innerHTML = `
            <div class="message-header">
                <span class="message-author">${escapeHtml(message.author)}</span>
                <span class="message-time">${message.time}${message.edited ? ' (已编辑)' : ''}</span>
            </div>
            <div class="message-content">${escapeHtml(message.text)}</div>
            <div class="message-actions">
                <button class="message-button edit-message-button" title="编辑">
                    <i class="fas fa-edit"></i> 编辑
                </button>
                <button class="message-button delete-message-button" title="删除">
                    <i class="fas fa-trash"></i> 删除
                </button>
            </div>
        `;
        
        // u6dfbu52a0u7f16u8f91u6309u94aeu4e8bu4ef6
        const editButton = messageElement.querySelector('.edit-message-button');
        if (editButton) {
            editButton.addEventListener('click', function() {
                startEdit(message.id);
            });
        }
        
        // u6dfbu52a0u5220u9664u6309u94aeu4e8bu4ef6
        const deleteButton = messageElement.querySelector('.delete-message-button');
        if (deleteButton) {
            deleteButton.addEventListener('click', function() {
                if (confirm('确定要删除这条留言吗？')) {
                    deleteMessage(message.id);
                }
            });
        }
        
        return messageElement;
    }
    
    // u5f00u59cbu7f16u8f91u7559u8a00
    function startEdit(messageId) {
        
        // u83b7u53d6u7559u8a00u6570u636e
        const messages = sharedList.cached('messages');
        const message = messages.find(m => m.id === messageId);
        
        if (message) {
            // u8bbeu7f6eu5f53u524du7f16u8f91u7684u7559u8a00ID
            editingMessageId = messageId;
            
            // u586bu5145u8868u5355
            messageTextInput.value = message.text;
            messageTextInput.focus();
            
            // u66f4u6539u63d0u4ea4u6309u94aeu6587u5b57
            const submitButton = messageForm.querySelector('button[type="submit"]');
            if (submitButton) {
                submitButton.textContent = '更新留言';
            }
        }
    }
    
    // 退出编辑状态
    function stopEdit() {
        editingMessageId = null;
        messageForm.querySelector('button[type="submit"]').textContent = '发送';
    }
    
    // 更新留言，返回该留言是否还存在
    async function updateMessage(messageId, newText) {
        const time = new Date().toLocaleString();
        const messages = await sharedList.change('messages', list => list.map(message =>
            message.id === messageId ? { ...message, text: newText, edited: true, time: time } : message
        ));
        loadMessages();
        return messages.some(message => message.id === messageId);
    }
    
    // 删除留言
    async function deleteMessage(messageId) {
        try {
            await sharedList.change('messages', list => list.filter(message => message.id !== messageId));
        } catch (error) {
            console.error('删除留言失败:', error);
            alert('留言删除失败。请检查网络或重新登录后再试。');
            return;
        }
        loadMessages();
        
        // 如果正在编辑被删除的留言，退出编辑状态
        if (editingMessageId === messageId) {
            stopEdit();
            messageTextInput.value = '';
        }
        showSavedMessage('留言已删除！');
    }
    
    // 保存新留言，最新的在最前面
    async function saveMessage(message) {
        await sharedList.change('messages', list => [message, ...list]);
        loadMessages();
    }
    
    // HTMLu8f6cu4e49u51fdu6570uff0cu9632u6b62XSSu653bu51fb
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
});
