const http = require('http');
const https = require('https');
const crypto = require('crypto');
const AUTH_URL = 'https://chatp.net/api?auth_new';

function varint(value) { const buf = []; while (value > 127) { buf.push((value & 127) | 128); value >>>= 7; } buf.push(value); return Buffer.from(buf); }
function stringField(number, value) { const v = Buffer.from(String(value), 'utf8'); return Buffer.concat([varint((number << 3) | 2), varint(v.length), v]); }
function readVarint(payload, offset) { let value = 0, shift = 0; while (offset < payload.length) { const byte = payload[offset++]; value |= (byte & 127) << shift; if (byte < 128) return [value, offset]; shift += 7; } throw new Error('invalid varint'); }
function protobufFields(payload) {
    const fields = {}; let offset = 0;
    while (offset < payload.length) {
        const [tag, o1] = readVarint(payload, offset); offset = o1;
        const number = tag >> 3, wireType = tag & 7;
        if (wireType === 0) { const [v, o2] = readVarint(payload, offset); offset = o2; (fields[number] = fields[number] || []).push(v); }
        else if (wireType === 2) { const [len, o2] = readVarint(payload, offset); offset = o2; const v = payload.slice(offset, offset + len); offset += len; (fields[number] = fields[number] || []).push(v); }
    } return fields;
}
function text(fields, number) { const arr = fields[number]; if (!arr || !Buffer.isBuffer(arr[0])) return ''; return arr[0].toString('utf8'); }

function authenticate(username, password) {
    return new Promise((resolve) => {
        const deviceId = crypto.randomBytes(16).toString('hex');
        const values = { 1: 'login', 2: username, 3: password, 4: '', 5: '', 6: crypto.randomUUID(), 7: '34', 8: 'android@', 9: '444', 10: '2', 11: deviceId, 12: '444$Node-Bot$34', 13: 'en', 14: '1' };
        const parts = []; for (const [num, val] of Object.entries(values)) parts.push(stringField(Number(num), val));
        const body = Buffer.concat(parts);
        const client = AUTH_URL.startsWith('https') ? https : http;
        const req = client.request(AUTH_URL, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': body.length } }, (res) => {
            const chunks = []; res.on('data', (c) => chunks.push(c));
            res.on('end', () => {
                try {
                    const f = protobufFields(Buffer.concat(chunks));
                    if (text(f, 1) !== 'ok') { resolve(null); return; }
                    resolve({ wsUrl: `wss://chatp.net:${text(f, 7)}/server`, auth: { method: text(f, 8), captchaId: text(f, 5), photoVersion: text(f, 4) }, deviceId });
                } catch (e) { resolve(null); }
            });
        });
        req.on('error', () => resolve(null)); req.write(body); req.end();
    });
}

function websocketHeaders(username, password, auth, deviceId) {
    const enc = (v) => Buffer.from(String(v)).toString('base64');
    if (auth.method === 'n') return { b: enc([auth.captchaId, deviceId, '444$Node-Bot$34', 'android', 'en', auth.photoVersion, ''].join('@')) };
    return { action: 'login', os: 'android', api_ver: '2', client_ver: '1', username: enc(username), password: enc(password), captcha_text: enc(''), captcha_id: enc(auth.captchaId), captcha_url: enc(''), m: enc('444$Node-Bot$34'), i: enc(deviceId), ver: enc('444'), sdk: enc('34') };
}

function jsonToProto(obj) {
    if (!obj || !obj.handler || obj.handler === 'login') return null;
    const parts = [stringField(1, obj.handler)];
    if (obj.handler === 'room_join') { parts.push(stringField(6, obj.name || obj.room)); return Buffer.concat(parts); }
    if (obj.type) parts.push(stringField(2, obj.type));
    if (obj.length !== undefined && obj.length !== '') parts.push(stringField(3, String(obj.length)));
    const targetField = obj.handler === 'chat_message' ? 4 : 6;
    if (obj.to || obj.room) parts.push(stringField(targetField, obj.to || obj.room));
    if (obj.body) parts.push(stringField(5, obj.body));
    if (obj.url) parts.push(stringField(7, obj.url));
    return Buffer.concat(parts);
}

function protoToJson(buf) {
    try {
        const fields = protobufFields(buf);
        const handlerId = fields[1] ? fields[1][0] : 0;
        if (handlerId === 6 && fields[10]) {
            const ev = protobufFields(fields[10][0]);
            return { handler: 'room_event', type: text(ev, 1), from: text(ev, 2) || text(ev, 22), body: text(ev, 6), room: text(ev, 13) };
        }
        if (handlerId === 12 && fields[9]) {
            const cm = protobufFields(fields[9][0]);
            return { handler: 'chat_message', from: text(cm, 3), body: text(cm, 5) };
        }
        return null;
    } catch (e) { return null; }
}

function roomPayload(handler, room) { return Buffer.concat([stringField(1, handler), stringField(6, room)]); }

module.exports = { authenticate, websocketHeaders, jsonToProto, protoToJson, roomPayload };