const { jsonToProto, protoToJson } = require('./chatp_proto');
const OriginalWebSocket = require('ws');

class PatchedWebSocket extends OriginalWebSocket {
    constructor(address, protocols, options) {
        // تغيير المنفذ تلقائياً إذا كان 5333
        if (typeof address === 'string' && address.includes('5333')) {
            address = address.replace('5333', '5335');
        }
        super(address, protocols, options);

        const origSend = this.send.bind(this);
        
        // اعتراض دالة الإرسال
        this.send = (payload) => {
            if (typeof payload === 'string') {
                try {
                    const obj = JSON.parse(payload);
                    const buf = jsonToProto(obj);
                    if (buf) return origSend(buf);
                    return; // إذا لم يتم تحويله، لا ترسله
                } catch (e) { 
                    return; // تجاهل النصوص غير الصالحة
                }
            }
            return origSend(payload);
        };

        // اعتراض دالة الاستقبال
        this.on('message', (data) => {
            try {
                if (Buffer.isBuffer(data)) {
                    const parsedData = protoToJson(data);
                    if (parsedData) {
                        // إرسال البيانات المحولة
                        this.emit('message', JSON.stringify(parsedData));
                    } else {
                        // إذا لم نتمكن من تحويلها، نتجاهلها
                    }
                } else {
                    // إذا كانت الرسالة نصاً (مثل ping/pong)، نمررها كما هي
                    this.emit('message', data);
                }
            } catch (error) {
                // تجاهل أي أخطاء أثناء معالجة الرسالة
                // console.error("Patch Error:", error);
            }
        });
    }
}

// تصدير الفئة بطريقة تعمل مع كل الملفات
PatchedWebSocket.Server = OriginalWebSocket.Server;
PatchedWebSocket.WebSocket = PatchedWebSocket;
module.exports = PatchedWebSocket;
module.exports.WebSocket = PatchedWebSocket;