// 1. تشغيل ملف السحر أولاً (قبل أي شيء)
require('./patch_connection');

const { Console } = require('console');
const fs = require('fs');
const path = require('path');
//const WebSocket = require('ws');
const moment = require('moment');

// 2. استدعاء ملفاتك القديمة كما هي
const ws_tebot = require('./ws_tebot');
const ws_Rooms = require('./ws_Rooms');
const { resetPointsAndAssets, getArrayLength } = require('./resetPoints');

const {
    updateLastTimeGift,
    canSendGift,
    saveLoginData,
    deleteUserFromFile,
    deleteRoomName,
    saveRoomName,
    readLoginDatatebot,
    isUserInMasterBot,
    readLoginDataRooms,
    removeUserFromMasterBot,
    addBlockedUser,
    getPuzzles,
    loadPuzzles,
    writeBlockedUsers,
    readGameData,
    users,
    addUserToMasterBot,
    writeUsersToFile,
    removeLastTimeGift,
    loadImagesData,
    readBlockedUsers,
    deleteBlockedUser,
    saveGameData,
    getRandomNumber,
    getRandomImage,
} = require('./functions');

async function startConnections() {
    const usersList = await readLoginDatatebot();
    if (usersList.length === 0) {
        console.log('No users in loginData.json');
    }
    ws_tebot({ username: 'bot', password: 'wldssss123wldssss1993', roomName: 'pak' });

    usersList.forEach(user => {
        if (user.username && user.password && user.roomName) {
            // ws_tebot({ username: user.username, password: user.password, roomName: user.roomName });
        }
    });
}

let joinedRooms = [];

async function startConnectionsBots() {
    const rooms = await readLoginDataRooms();
    if (rooms.length === 0) {
        console.log('No rooms in rooms.json');
        return;
    }
    ws_Rooms({ username: 'bot', password: 'wldssss123wldssss1993', roomName: '' });

    rooms.forEach(room => {
        if (room && !joinedRooms.includes(room)) {
            joinedRooms.push(room);
        }
    });
}

function processMessage(message) {
    let parsedData;
    try { parsedData = JSON.parse(message); } catch (e) { return; }
    if (parsedData.handler === 'chat_message') {
        const body = parsedData.body || '';
        if (!body.includes('@')) return;
        const parts = body.split('@');
        const command = parts[0];

        if (command === 'login' && parts.length === 4) {
            saveLoginData({ username: parts[1], password: parts[2], roomName: parts[3] });
        } else if (command === 'dc' && parts.length === 2) {
            deleteUserFromFile(parts[1]);
        }
    }
}

// سيرفر محلي على 8080 (اختياري)
const wss = new WebSocket.Server({ port: 8080 });
wss.on('connection', (ws) => {
    console.log('New connection established');
    ws.on('message', (message) => processMessage(message));
    ws.on('close', () => console.log('Connection closed'));
});
wss.on('listening', () => {
    console.log('WebSocket server is running on ws://localhost:8080');
});

// بدء التشغيل
startConnections();
startConnectionsBots();
