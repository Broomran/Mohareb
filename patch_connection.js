const { jsonToProto, protoToJson } = require('./chatp_proto');
const OriginalWebSocket = require('ws');

class PatchedWebSocket extends OriginalWebSocket {
    constructor(address, protocols, options) {
        if (typeof address === 'string' && address.includes('5333')) {
            address = address.replace('5333', '5335');
        }
        super(address, protocols, options);

        const origSend = this.send.bind(this);
        this.send = (payload) => {
            if (typeof payload === 'string') {
                try {
                    const obj = JSON.parse(payload);
                    const buf = jsonToProto(obj);
                    if (buf) return origSend(buf);
                    return;
                } catch (e) { return; }
            }
            return origSend(payload);
        };

        this.on('message', (data) => {
            if (Buffer.isBuffer(data)) {
                const parsedData = protoToJson(data);
                if (parsedData) {
                    this.emit('message', JSON.stringify(parsedData));
                }
            }
        });
    }
}

PatchedWebSocket.Server = OriginalWebSocket.Server;
PatchedWebSocket.WebSocket = PatchedWebSocket;
require.cache[require.resolve('ws')].exports = PatchedWebSocket;

// السطر الجديد لتصدير الفئة مباشرة
module.exports = PatchedWebSocket;
module.exports.WebSocket = PatchedWebSocket;
