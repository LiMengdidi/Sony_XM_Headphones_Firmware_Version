"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = __importDefault(require("fs"));
const zlib_1 = __importDefault(require("zlib"));
const https_1 = __importDefault(require("https"));
const crypto_1 = __importDefault(require("crypto"));
const categoryID = process.argv[2] || 'HP001';
const serviceID = process.argv[3] || 'MDRID285300';
https_1.default.get(`https://info.update.sony.net/${categoryID}/${serviceID}/info/info.xml`, {
    headers: {
        'User-Agent': 'Dalvik/2.1.0 (Linux; U; Android 11; XQ-AT52 Build/58.1.A.5.159)',
        'Accept-Encoding': 'gzip'
    }
}, res => {
    let cRes;
    const rawData = [];
    switch (res.headers['content-encoding']) {
        case 'gzip':
            cRes = res.pipe(zlib_1.default.createGunzip());
            break;
        case 'deflate':
            cRes = res.pipe(zlib_1.default.createInflate());
            break;
        default:
            cRes = res;
            break;
    }
    cRes
        .on('data', (chunk) => rawData.push(chunk))
        .on('end', () => {
        const data = Buffer.concat(rawData);
        if (res.statusCode !== 200) {
            return console.error('服务器错误', res.statusCode, data.toString());
        }
        const headerLength = data.indexOf('\n\n');
        const header = data.slice(0, headerLength).toString();
        const headerSplit = header.match(/eaid:(?<eaid>.*)\ndaid:(?<daid>.*)\ndigest:(?<digest>.*)/);
        if (headerSplit === null) {
            return console.error('数据头错误', header);
        }
        const { eaid, daid, digest } = headerSplit.groups;
        let enc = '';
        switch (eaid) {
            case 'ENC0001':
                enc = 'none';
                break;
            case 'ENC0002':
                enc = 'des-ede3';
                break;
            case 'ENC0003':
                enc = 'aes-128-ecb';
                break;
            default:
                break;
        }
        let has = '';
        switch (daid) {
            case 'HAS0001':
                has = 'none';
                break;
            case 'HAS0002':
                has = 'md5';
                break;
            case 'HAS0003':
                has = 'sha1';
                break;
            default:
                break;
        }
        if (enc === '' || has === '') {
            return console.error('加密信息错误', header);
        }
        const cryptedData = data.slice(headerLength + 2);
        let decryptedData = '';
        if (enc === 'none') {
            decryptedData = cryptedData.toString();
        }
        else {
            if (enc === 'des-ede3') {
                const keyBuffer = Buffer.alloc(24);
                const decipher = crypto_1.default.createDecipheriv(enc, keyBuffer, '');
                decipher.setAutoPadding(false);
                decryptedData = Buffer.concat([decipher.update(cryptedData), decipher.final()]).toString();
            }
            else {
                decryptedData = AESdecipher(cryptedData);
            }
        }
        if (has !== 'none') {
            const dataHash = gethash(has, decryptedData);
            const hash = gethash(has, dataHash + serviceID + categoryID);
            if (hash !== digest) {
                decryptedData = AESdecipher(cryptedData, true);
                const dataHashGM = gethash(has, decryptedData);
                const hashGM = gethash(has, dataHashGM + serviceID + categoryID);
                if (hashGM !== digest) {
                    return console.error('数据校验错误', header);
                }
            }
        }
        fs_1.default.writeFile(`./${categoryID}_${serviceID}.xml`, decryptedData, error => {
            if (error !== null) {
                console.error('数据写入错误', error);
            }
        });
    })
        .on('error', e => {
        console.error('数据接收错误', e);
    });
})
    .on('error', e => {
    console.error('请求错误', e);
});
function AESdecipher(cryptedData, GM = false) {
    let keyBuffer;
    if (GM) {
        keyBuffer = Buffer.from('73e84a54d05837a8acdc5d9e2d652b97', 'hex');
    }
    else {
        keyBuffer = Buffer.from('4fa27999ffd08b1fe4d260d57b6d3c17', 'hex');
    }
    const decipher = crypto_1.default.createDecipheriv('aes-128-ecb', keyBuffer, '');
    decipher.setAutoPadding(false);
    return Buffer.concat([decipher.update(cryptedData), decipher.final()]).toString();
}
function gethash(algorithm, data) {
    return crypto_1.default.createHash(algorithm).update(data).digest('hex');
}
