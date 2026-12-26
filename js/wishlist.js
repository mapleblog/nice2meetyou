/**
 * 愿望清单功能
 */
document.addEventListener('DOMContentLoaded', function() {
    // 获取DOM元素
    const wishlistForm = document.getElementById('wishlist-form');
    const wishTitleInput = document.getElementById('wish-title');
    const wishDescriptionInput = document.getElementById('wish-description');
    const wishTargetDateInput = document.getElementById('wish-target-date');
    const selectedTypeInput = document.getElementById('selected-type');
    const typeOptions = document.querySelectorAll('.wish-type-option');
    const wishList = document.getElementById('wish-list');

    // 当前正在编辑的愿望ID
    let editingWishId = null;

    // 初始化
    initWishlist();

    /**
     * 初始化愿望清单功能
     */
    function initWishlist() {
        // 先显示本地缓存，再从 Firebase 更新
        loadWishes();
        sharedList.load('wishes')
            .then(removeUndefinedWishes)
            .then(loadWishes)
            .catch(error => console.error('从 Firebase 加载愿望失败:', error));

        // 设置优先级选择事件
        setupPrioritySelection();

        // 设置表单提交事件
        if (wishlistForm) {
            wishlistForm.addEventListener('submit', handleWishSubmit);
        } else {
            console.error('愿望清单表单元素不存在');
        }
    }

    /**
     * 设置类型选择功能
     */
    function setupPrioritySelection() {
        typeOptions.forEach(option => {
            option.addEventListener('click', function() {
                // 移除其他选项的选中状态
                typeOptions.forEach(opt => opt.classList.remove('selected'));
                
                // 添加当前选项的选中状态
                this.classList.add('selected');
                
                // 更新隐藏输入框的值
                selectedTypeInput.value = this.dataset.type;
            });
        });
    }

    /**
     * 处理愿望表单提交
     */
    async function handleWishSubmit(event) {
        event.preventDefault();
        
        // 获取表单数据
        const title = wishTitleInput.value.trim();
        const description = wishDescriptionInput.value.trim();
        const targetDate = wishTargetDateInput.value;
        const type = selectedTypeInput.value;
        
        // 验证表单
        if (!title) {
            alert('请输入愿望标题');
            return;
        }
        
        if (!type) {
            alert('请选择愿望类型');
            return;
        }
        
        const fields = {
            title: escapeHtml(title),
            description: escapeHtml(description),
            type: type,
            targetDate: targetDate
        };
        
        // 保存成功后才重置表单
        const submitButton = wishlistForm.querySelector('.submit-button');
        submitButton.disabled = true;
        try {
            if (editingWishId) {
                const found = await updateWish(editingWishId, fields);
                if (!found) {
                    stopEditWish();
                    alert('这个愿望已被删除。内容已保留，再次点击添加可作为新愿望保存。');
                    return;
                }
            } else {
                await saveWish({
                    id: Date.now(),
                    ...fields,
                    createdAt: Date.now(),
                    completed: false
                });
            }
            resetWishForm();
        } catch (error) {
            console.error('保存愿望失败:', error);
            alert('愿望保存失败，内容已保留。请检查网络或重新登录后再试。');
        } finally {
            submitButton.disabled = false;
        }
    }

    /**
     * 退出编辑状态
     */
    function stopEditWish() {
        editingWishId = null;
        wishlistForm.querySelector('.submit-button').textContent = '添加愿望';
    }

    /**
     * 重置愿望表单
     */
    function resetWishForm() {
        wishTitleInput.value = '';
        wishDescriptionInput.value = '';
        wishTargetDateInput.value = '';
        selectedTypeInput.value = '';
        
        // 移除所有类型选项的选中状态
        typeOptions.forEach(option => option.classList.remove('selected'));
        
        stopEditWish();
    }

    /**
     * 保存新愿望
     */
    async function saveWish(wish) {
        await sharedList.change('wishes', list => [...list, wish]);
        loadWishes();
    }

    /**
     * 更新愿望，返回该愿望是否还存在
     */
    async function updateWish(wishId, changes) {
        const wishes = await sharedList.change('wishes', list => list.map(wish =>
            wish.id === wishId ? { ...wish, ...changes } : wish
        ));
        loadWishes();
        return wishes.some(wish => wish.id === wishId);
    }

    /**
     * 删除愿望
     */
    async function deleteWish(wishId) {
        try {
            await sharedList.change('wishes', list => list.filter(wish => wish.id !== wishId));
        } catch (error) {
            console.error('删除愿望失败:', error);
            alert('愿望删除失败。请检查网络或重新登录后再试。');
            return;
        }
        loadWishes();
        
        // 如果正在编辑被删除的愿望，重置表单
        if (editingWishId === wishId) {
            resetWishForm();
        }
    }

    /**
     * 删除标题为 undefined 的愿望
     */
    async function removeUndefinedWishes(wishes) {
        const isValid = wish => wish.title !== undefined && wish.title !== 'undefined' && wish.title.trim() !== '';
        
        if (!wishes.every(isValid)) {
            await sharedList.change('wishes', list => list.filter(isValid));
        }
    }

    /**
     * 加载愿望列表
     */
    function loadWishes() {
        // 清空愿望列表
        if (wishList) {
            wishList.innerHTML = '';
        } else {
            console.error('愿望列表元素不存在');
            return;
        }
        
        // 获取保存的愿望
        const wishes = sharedList.cached('wishes');
        
        if (wishes.length === 0) {
            wishList.innerHTML = '';
            return;
        }
        
        // 按类型和创建时间排序
        wishes.sort((a, b) => {
            // 首先按完成状态排序（未完成的在前）
            if (a.completed !== b.completed) {
                return a.completed ? 1 : -1;
            }
            
            // 然后按类型分组（保持相同类型的愿望在一起）
            if (a.type !== b.type) {
                // 按类型字母序排序
                return a.type.localeCompare(b.type);
            }
            
            // 最后按创建时间降序排序
            return b.createdAt - a.createdAt;
        });
        
        // 显示愿望
        wishes.forEach(wish => {
            const wishElement = createWishElement(wish);
            wishList.appendChild(wishElement);
        });
    }

    /**
     * 创建愿望元素
     */
    function createWishElement(wish) {
        const wishElement = document.createElement('div');
        wishElement.className = 'wish-item';
        wishElement.dataset.id = wish.id;
        wishElement.dataset.type = wish.type;
        
        // 获取类型图标
        let typeIcon = '';
        switch(wish.type) {
            case 'travel':
                typeIcon = '<i class="fas fa-plane" style="color: #64b5f6;"></i>';
                break;
            case 'food':
                typeIcon = '<i class="fas fa-utensils" style="color: #ff8a65;"></i>';
                break;
            case 'activity':
                typeIcon = '<i class="fas fa-hiking" style="color: #81c784;"></i>';
                break;
            case 'other':
                typeIcon = '<i class="fas fa-star" style="color: #ba68c8;"></i>';
                break;
        }
        
        // 格式化日期
        const createdDate = new Date(wish.createdAt).toLocaleDateString('zh-CN');
        let targetDateDisplay = '';
        
        if (wish.targetDate) {
            targetDateDisplay = `<div class="wish-target-date"><i class="fas fa-calendar-alt"></i> 目标日期: ${wish.targetDate}</div>`;
        }
        
        // 构建HTML
        wishElement.innerHTML = `
            <div class="wish-item-header">
                <div class="wish-item-title">
                    ${typeIcon} ${wish.title}
                </div>
                <div class="wish-item-date">
                    <i class="fas fa-clock"></i> 创建于 ${createdDate}
                </div>
            </div>
            <div class="wish-item-description">${wish.description || '无描述'}</div>
            ${targetDateDisplay || ''}
            <div class="wish-item-actions">
                <div class="wish-status ${wish.completed ? 'completed' : ''}">
                    ${wish.completed ? '<i class="fas fa-check-circle"></i> 已完成' : '<i class="far fa-circle"></i> 未完成'}
                </div>
                <div class="wish-action-buttons">
                    <button class="wish-action-button complete-wish-button" data-id="${wish.id}">
                        <i class="fas ${wish.completed ? 'fa-undo' : 'fa-check'}"></i> ${wish.completed ? '撤销' : '完成'}
                    </button>
                    <button class="wish-action-button edit-wish-button" data-id="${wish.id}">
                        <i class="fas fa-edit"></i> 编辑
                    </button>
                    <button class="wish-action-button delete-wish-button" data-id="${wish.id}">
                        <i class="fas fa-trash"></i> 删除
                    </button>
                </div>
            </div>
        `;
        
        // 添加事件监听器
        addWishEventListeners(wishElement);
        
        return wishElement;
    }

    /**
     * 为愿望元素添加事件监听器
     */
    function addWishEventListeners(wishElement) {
        // 完成/撤销按钮
        const completeButton = wishElement.querySelector('.complete-wish-button');
        if (completeButton) {
            completeButton.addEventListener('click', function() {
                const wishId = parseInt(this.dataset.id);
                toggleWishCompletion(wishId);
            });
        }
        
        // 编辑按钮
        const editButton = wishElement.querySelector('.edit-wish-button');
        if (editButton) {
            editButton.addEventListener('click', function() {
                const wishId = parseInt(this.dataset.id);
                editWish(wishId);
            });
        }
        
        // 删除按钮
        const deleteButton = wishElement.querySelector('.delete-wish-button');
        if (deleteButton) {
            deleteButton.addEventListener('click', function() {
                const wishId = parseInt(this.dataset.id);
                if (confirm('确定要删除这个愿望吗？')) {
                    deleteWish(wishId);
                }
            });
        }
    }

    /**
     * 切换愿望完成状态
     */
    async function toggleWishCompletion(wishId) {
        const wish = sharedList.cached('wishes').find(wish => wish.id === wishId);
        if (!wish) return;
        
        try {
            await updateWish(wishId, { completed: !wish.completed });
        } catch (error) {
            console.error('更新愿望失败:', error);
            alert('愿望更新失败。请检查网络或重新登录后再试。');
        }
    }

    /**
     * 编辑愿望
     */
    function editWish(wishId) {
        const wish = sharedList.cached('wishes').find(wish => wish.id === wishId);
        
        if (!wish) return;
        
        // 填充表单
        wishTitleInput.value = unescapeHtml(wish.title);
        wishDescriptionInput.value = unescapeHtml(wish.description || '');
        wishTargetDateInput.value = wish.targetDate || '';
        
        // 设置类型
        selectedTypeInput.value = wish.type;
        typeOptions.forEach(option => {
            if (option.dataset.type === wish.type) {
                option.classList.add('selected');
            } else {
                option.classList.remove('selected');
            }
        });
        
        // 进入编辑状态
        editingWishId = wishId;
        wishlistForm.querySelector('.submit-button').textContent = '更新愿望';
        
        // 滚动到表单位置
        wishlistForm.scrollIntoView({ behavior: 'smooth' });
    }

    /**
     * HTML转义函数
     */
    function escapeHtml(text) {
        if (!text) return '';
        
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        
        return text.replace(/[&<>"']/g, function(m) { return map[m]; });
    }

    /**
     * HTML反转义函数
     */
    function unescapeHtml(text) {
        if (!text) return '';
        
        const map = {
            '&amp;': '&',
            '&lt;': '<',
            '&gt;': '>',
            '&quot;': '"',
            '&#039;': "'"
        };
        
        return text.replace(/&amp;|&lt;|&gt;|&quot;|&#039;/g, function(m) { return map[m]; });
    }
});
