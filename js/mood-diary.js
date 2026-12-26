// u5fc3u60c5u65e5u8bb0u529fu80fd
document.addEventListener('DOMContentLoaded', function() {
    
    // 获取DOM元素
    const moodForm = document.getElementById('mood-form');
    const moodList = document.getElementById('mood-list');
    const moodIcons = document.querySelectorAll('.mood-icon');
    const selectedMoodInput = document.getElementById('selected-mood');
    const moodTitleInput = document.getElementById('mood-title');
    const moodContentInput = document.getElementById('mood-content');
    
    // 当前正在编辑的日记ID
    let editingMoodId = null;
    
    // 先显示本地缓存，再从 Firebase 更新
    loadMoods();
    sharedList.load('moods')
        .then(loadMoods)
        .catch(error => console.error('从 Firebase 加载日记失败:', error));
    
    // 心情图标点击事件
    moodIcons.forEach(icon => {
        icon.addEventListener('click', function() {
            // 移除其他图标的选中状态
            moodIcons.forEach(i => i.classList.remove('selected'));
            
            // 添加当前图标的选中状态
            this.classList.add('selected');
            
            // 保存选中的心情
            selectedMoodInput.value = this.getAttribute('data-mood');
        });
    });
    
    // 提交日记表单事件
    moodForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const title = moodTitleInput.value.trim();
        const content = moodContentInput.value.trim();
        const mood = selectedMoodInput.value;
        
        if (!title) {
            alert('请输入日记标题');
            return;
        }
        
        if (!content) {
            alert('请输入日记内容');
            return;
        }
        
        if (!mood) {
            alert('请选择今日心情');
            return;
        }
        
        // 保存成功后才重置表单并提示成功
        const submitButton = moodForm.querySelector('.submit-button');
        submitButton.disabled = true;
        try {
            if (editingMoodId) {
                const found = await updateMood(editingMoodId, title, content, mood);
                if (!found) {
                    stopEditMood();
                    alert('这篇日记已被删除。内容已保留，再次点击保存可作为新日记保存。');
                    return;
                }
                resetMoodForm();
                alert('日记已更新！');
            } else {
                await saveMood({
                    id: Date.now(),
                    title: title,
                    content: content,
                    mood: mood,
                    date: new Date().toLocaleString(),
                    createdAt: Date.now()
                });
                resetMoodForm();
                alert('日记保存成功！');
            }
        } catch (error) {
            console.error('保存日记失败:', error);
            alert('日记保存失败，内容已保留。请检查网络或重新登录后再试。');
        } finally {
            submitButton.disabled = false;
        }
    });
    
    // 加载所有日记
    function loadMoods() {
        
        // 清空日记列表
        if (moodList) {
            moodList.innerHTML = '';
        } else {
            console.error('日记列表元素不存在');
            return;
        }
        
        // 获取保存的日记
        const moods = sharedList.cached('moods');
        
        if (moods.length === 0) {
            moodList.innerHTML = '';
            return;
        }
        
        // 按创建时间降序排序
        moods.sort((a, b) => b.createdAt - a.createdAt);
        
        // 显示日记
        moods.forEach(mood => {
            const moodElement = createMoodElement(mood);
            moodList.appendChild(moodElement);
        });
    }
    
    // 创建日记元素
    function createMoodElement(mood) {
        const moodElement = document.createElement('div');
        moodElement.className = 'mood-item';
        moodElement.dataset.id = mood.id;
        moodElement.dataset.mood = mood.mood;
        
        // 获取心情图标
        let moodIcon = '';
        switch(mood.mood) {
            case 'happy':
                moodIcon = '<i class="fas fa-smile" style="color: #ffd54f;"></i>';
                break;
            case 'calm':
                moodIcon = '<i class="fas fa-meh" style="color: #81d4fa;"></i>';
                break;
            case 'sad':
                moodIcon = '<i class="fas fa-frown" style="color: #90a4ae;"></i>';
                break;
            case 'excited':
                moodIcon = '<i class="fas fa-grin-stars" style="color: #ff8a65;"></i>';
                break;
            case 'tired':
                moodIcon = '<i class="fas fa-tired" style="color: #9575cd;"></i>';
                break;
            default:
                moodIcon = '<i class="fas fa-book"></i>';
        }
        
        moodElement.innerHTML = `
            <div class="mood-item-header">
                <div class="mood-item-title">${moodIcon} ${escapeHtml(mood.title)}</div>
                <div class="mood-item-date">${mood.date}</div>
            </div>
            <div class="mood-item-content">${escapeHtml(mood.content)}</div>
            <div class="mood-item-actions">
                <button class="mood-action-button edit-mood-button" title="编辑">
                    <i class="fas fa-edit"></i> 编辑
                </button>
                <button class="mood-action-button delete-mood-button" title="删除">
                    <i class="fas fa-trash"></i> 删除
                </button>
            </div>
        `;
        
        // 添加编辑按钮事件
        const editButton = moodElement.querySelector('.edit-mood-button');
        if (editButton) {
            editButton.addEventListener('click', function() {
                startEditMood(mood.id);
            });
        }
        
        // 添加删除按钮事件
        const deleteButton = moodElement.querySelector('.delete-mood-button');
        if (deleteButton) {
            deleteButton.addEventListener('click', function() {
                if (confirm('确定要删除这篇日记吗？')) {
                    deleteMood(mood.id);
                }
            });
        }
        
        return moodElement;
    }
    
    // 开始编辑日记
    function startEditMood(moodId) {
        
        // 获取日记数据
        const moods = sharedList.cached('moods');
        const mood = moods.find(m => m.id === moodId);
        
        if (mood) {
            // 设置当前编辑的日记ID
            editingMoodId = moodId;
            
            // 填充表单
            moodTitleInput.value = mood.title;
            moodContentInput.value = mood.content;
            selectedMoodInput.value = mood.mood;
            
            // 选中对应的心情图标
            moodIcons.forEach(icon => {
                if (icon.getAttribute('data-mood') === mood.mood) {
                    icon.classList.add('selected');
                } else {
                    icon.classList.remove('selected');
                }
            });
            
            // 滚动到表单位置
            moodForm.scrollIntoView({ behavior: 'smooth' });
            
            // 更改提交按钮文字
            const submitButton = moodForm.querySelector('.submit-button');
            if (submitButton) {
                submitButton.textContent = '更新日记';
            }
        }
    }
    
    // 更新日记，返回该日记是否还存在
    async function updateMood(moodId, title, content, mood) {
        const changes = {
            title: title,
            content: content,
            mood: mood,
            edited: true,
            editDate: new Date().toLocaleString()
        };
        const moods = await sharedList.change('moods', list => list.map(entry =>
            entry.id === moodId ? { ...entry, ...changes } : entry
        ));
        loadMoods();
        return moods.some(entry => entry.id === moodId);
    }
    
    // 删除日记
    async function deleteMood(moodId) {
        try {
            await sharedList.change('moods', list => list.filter(mood => mood.id !== moodId));
        } catch (error) {
            console.error('删除日记失败:', error);
            alert('日记删除失败。请检查网络或重新登录后再试。');
            return;
        }
        loadMoods();
        
        // 如果正在编辑被删除的日记，重置表单
        if (editingMoodId === moodId) {
            resetMoodForm();
        }
    }
    
    // 保存新日记
    async function saveMood(mood) {
        await sharedList.change('moods', list => [...list, mood]);
        loadMoods();
    }
    
    // 退出编辑状态
    function stopEditMood() {
        editingMoodId = null;
        moodForm.querySelector('.submit-button').textContent = '保存日记';
    }
    
    // 重置日记表单
    function resetMoodForm() {
        moodTitleInput.value = '';
        moodContentInput.value = '';
        selectedMoodInput.value = '';
        
        // 移除所有心情图标的选中状态
        moodIcons.forEach(icon => icon.classList.remove('selected'));
        
        stopEditMood();
    }
    
    // HTML转义函数，防止XSS攻击
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
});
