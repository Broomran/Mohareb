const { jsonToProto, protoToJson } = require('./chatp_proto');
const OriginalWebSocket = require('ws');

class PatchedWebSocket extends OriginalWebSocket {
    constructor(address, protocols, options) {
        // 1. تغيير المنفذ تلقائياً إذا كان 5333
        if (typeof address === 'string' && address.includes('5333')) {
            address = address.replace('5333', '5335');
        }
        
        super(address, protocols, options);

        // 2. اعتراض دالة الإرسال (Send)
        const origSend = this.send.bind(this);
        this.send = (payload) => {
            if (typeof payload === 'string') {
                try {
                    const obj = JSON.parse(payload);
                    const buf = jsonToProto(obj);
                    if (buf) return origSend(buf);
                    return;
                } catch (e) { 
                    return; 
                }
            }
            return origSend(payload);
        };

        // 3. اعتراض دالة الاستقبال (Receive)
        // نستخدم OriginalWebSocket.prototype لتجنب الحلقة اللانهائية
        OriginalWebSocket.prototype.on.call(this, 'message', (data) => {
            try {
                if (Buffer.isBuffer(data)) {
                    const parsedData = protoToJson(data);
                    if (parsedData) {
                        // نستخدم setTimeout لتجنب أي تعارض في الأحداث
                        setTimeout(() => {
                            // هنا نرسل الحدث للمستمعين (مثل ws_Rooms)
                            this.emit('message', JSON.stringify(parsedData));
                        }, 0);
                    }
                } else {
                    setTimeout(() => {
                        this.emit('message', data);
                    }, 0);
                }
            } catch (error) {
                // تجاهل الأخطاء الصامتة
            }
        });
    }
}

// تصدير الفئة بشكل صحيح لتعمل مع جميع الملفات
PatchedWebSocket.Server = OriginalWebSocket.Server;
PatchedWebSocket.WebSocket = PatchedWebSocket;
module.exports = PatchedWebSocket;
module.exports.WebSocket = PatchedWebSocket;
require.cache[require.resolve('ws')].exports = PatchedWebSocket;