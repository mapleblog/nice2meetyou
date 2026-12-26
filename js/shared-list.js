/**
 * 共享列表（messages、moods、wishes）
 * Firebase 是唯一的数据源，localStorage 只是加载前用来显示的缓存
 */
(function() {
    function toList(value) {
        return Object.values(value || {}).filter(Boolean);
    }

    function cache(name, list) {
        localStorage.setItem(name, JSON.stringify(list));
        return list;
    }

    window.sharedList = {
        // 上次同步到本地的列表
        cached(name) {
            return toList(JSON.parse(localStorage.getItem(name)));
        },

        // 从 Firebase 读取最新列表
        async load(name) {
            const snapshot = await firebase.database().ref(name).once('value');
            const list = toList(snapshot.val());

            // 云端为空时会清空本地列表，先留一份备份，以防本地有从未同步过的内容
            const previous = this.cached(name);
            if (list.length === 0 && previous.length > 0) {
                cache(name + '_backup', previous);
            }
            return cache(name, list);
        },

        // 用事务修改列表，确保基于云端最新数据，不会覆盖另一台设备的内容
        // edit 可能被调用多次（第一次可能是空列表），所以不能有副作用
        async change(name, edit) {
            const result = await firebase.database().ref(name)
                .transaction(current => edit(toList(current)), undefined, false);
            return cache(name, toList(result.snapshot.val()));
        }
    };
}());
