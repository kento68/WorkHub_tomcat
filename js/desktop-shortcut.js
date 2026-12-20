'use strict';
(() => {
	const encoder = new TextEncoder();
	// 外部ライブラリを使わず、画像・設定・固定ツールを無圧縮ZIPにまとめる。
	function zip(files) {
		const parts = [], central = [];
		let offset = 0, centralSize = 0;
		for (const [filename, content] of Object.entries(files)) {
			const name = encoder.encode(filename);
			const data = typeof content === 'string' ? encoder.encode(content) : content;
			let crc = 0xffffffff;
			for (const byte of data) {
				crc ^= byte;
				for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
			}
			crc = (crc ^ 0xffffffff) >>> 0;
			const header = new Uint8Array(30 + name.length), view = new DataView(header.buffer);
			view.setUint32(0, 0x04034b50, true); view.setUint16(4, 20, true);
			view.setUint16(6, 0x0800, true); view.setUint16(12, 33, true);
			view.setUint32(14, crc, true); view.setUint32(18, data.length, true);
			view.setUint32(22, data.length, true); view.setUint16(26, name.length, true); header.set(name, 30);
			const record = new Uint8Array(46 + name.length), entry = new DataView(record.buffer);
			entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true); entry.setUint16(6, 20, true);
			entry.setUint16(8, 0x0800, true); entry.setUint16(14, 33, true);
			entry.setUint32(16, crc, true); entry.setUint32(20, data.length, true); entry.setUint32(24, data.length, true);
			entry.setUint16(28, name.length, true); entry.setUint32(42, offset, true); record.set(name, 46);
			parts.push(header, data); central.push(record); centralSize += record.length; offset += header.length + data.length;
		}
		const end = new Uint8Array(22), footer = new DataView(end.buffer);
		footer.setUint32(0, 0x06054b50, true); footer.setUint16(8, central.length, true); footer.setUint16(10, central.length, true);
		footer.setUint32(12, centralSize, true); footer.setUint32(16, offset, true);
		return new Blob([...parts, ...central, end], { type: 'application/zip' });
	}

	/** JSONの値はコードへ埋め込まず、起動URLを検証してデータファイルへ保存する。 */
	window.WorkHubDesktopShortcut = {
		create(data, origin = location.origin) {
			if (!/^app-\d+-(normal|tomcat)$/.test(data.key)) throw new Error('Invalid application key');
			const target = new URL(data.url, origin);
			if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) throw new Error('Invalid URL');
			const icon = Uint8Array.from(atob(data.icon), c => c.charCodeAt(0));
			if (icon.length < 22 || icon[0] !== 0 || icon[1] !== 0 || icon[2] !== 1 || icon[3] !== 0) throw new Error('Invalid icon');
			return zip({
				'install.cmd': data.installer,
				'shortcut.json': JSON.stringify({ name: data.name, key: data.key, url: target.href }, null, 2),
				'icon.ico': icon,
				'はじめに.txt': '\ufeff登録アイコン付きショートカットの追加\r\n\r\n1. ZIPを右クリックし「すべて展開」を選びます。\r\n2. 展開先のinstall.cmdをダブルクリックします。\r\n3. Createdと表示されたらデスクトップを確認してください。\r\n\r\nアイコンはユーザーのLocalAppData\\WorkHub\\Shortcutsへ保存されます。追加後は展開したフォルダーを削除できます。\r\nアプリ本体のインストールや、メール送信、管理者権限での操作は行いません。\r\n同じアプリ・同じ版を再度追加すると、同名のWorkHubショートカットを更新します。\r\n登録アイコンやURLが変わった場合は、再度追加してください。\r\n端末のポリシーでツールの実行が制限されている場合は、管理者へ確認してください。\r\n',
			});
		},
	};
})();
