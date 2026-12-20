"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = __importDefault(require("fs"));
const zlib_1 = __importDefault(require("zlib"));
const http_1 = __importDefault(require("http"));
const https_1 = __importDefault(require("https"));
const crypto_1 = __importDefault(require("crypto"));
if (!fs_1.default.existsSync('./mdrdownload.json')) {
    fs_1.default.writeFileSync('./mdrdownload.json', '{"data":{},"lastID":2853}');
}
if (!fs_1.default.existsSync('./firmware/')) {
    fs_1.default.mkdirSync('./firmware/');
}
const options = JSON.parse(fs_1.default.readFileSync('./mdrdownload.json').toString());
const MIN = options.lastID;
const LAST = options.lastID === 2853 ? 100 : 10;
(async () => {
    if (options.data !== undefined) {
        for (const serviceID in options.data) {
            await getInfo(options.data[serviceID].category, serviceID);
        }
    }
    for (let categoryID = 1; categoryID < 3; categoryID++) {
        for (let serviceID = MIN - 10; serviceID < MIN + LAST; serviceID++) {
            if ((categoryID === 1 && serviceID > 2942) || (categoryID === 2 && serviceID < 2943) || serviceID in options.data) {
                continue;
            }
            const category = `HP00${categoryID}`;
            await getInfo(category, serviceID.toString());
        }
    }
})();
function saveOptions() {
    fs_1.default.writeFileSync('./mdrdownload.json', JSON.stringify(options, undefined, 2));
}
function webGet(url) {
    return new Promise((resolve, _reject) => {
        let web;
        if (url.startsWith('https')) {
            web = https_1.default;
        }
        else {
            web = http_1.default;
        }
        web.get(url, {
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
                    console.error('服务器错误, Server error', res.statusCode, data.toString());
                    resolve(undefined);
                }
                resolve(data);
            })
                .on('error', e => {
                console.error('数据接收错误, Data receiving error', e);
                resolve(undefined);
            });
        })
            .on('error', e => {
            console.error('请求错误, Request error', e);
            resolve(undefined);
        });
    });
}
async function getInfo(category, serviceID) {
    for (let i = 0; i <= 3; i++) {
        const service = `MDRID${serviceID}0${i}`;
        const data = await webGet(`https://info.update.sony.net/${category}/${service}/info/info.xml`);
        if (data === undefined) {
            console.error('数据获取错误, Error getting data', category, service);
            continue;
        }
        const headerLength = data.indexOf('\n\n');
        const header = data.slice(0, headerLength).toString();
        const headerSplit = header.match(/eaid:(?<eaid>.*)\ndaid:(?<daid>.*)\ndigest:(?<digest>.*)/);
        if (headerSplit === null) {
            console.error('数据头错误, Data header error', header);
            continue;
        }
        const { eaid, daid, digest } = headerSplit.groups;
        let enc = '';
        switch (eaid.toUpperCase()) {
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
        switch (daid.toUpperCase()) {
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
            console.error('加密信息错误, Encryption information error', header);
            continue;
        }
        const cryptedData = data.slice(headerLength + 2);
        let decryptedData = '';
        if (enc === 'none') {
            decryptedData = cryptedData.toString();
        }
        else {
            if (enc === 'des-ede3') {
                decryptedData = DESdecipher(cryptedData);
            }
            else {
                decryptedData = AESdecipher(cryptedData);
            }
        }
        if (has !== 'none') {
            const dataHash = gethash(has, decryptedData);
            const hash = gethash(has, dataHash + service + category);
            if (hash !== digest) {
                decryptedData = AESdecipher(cryptedData, true);
                const dataHashGM = gethash(has, decryptedData);
                const hashGM = gethash(has, dataHashGM + service + category);
                if (hashGM !== digest) {
                    console.error('数据校验错误, Data validation error', header);
                    continue;
                }
            }
        }
        if (!isXML(decryptedData)) {
            console.error('XML数据错误, XML data error', header);
            continue;
        }
        await getFirmware(decryptedData, category, service, serviceID);
    }
}
function DESdecipher(cryptedData) {
    const keyBuffer = Buffer.alloc(24);
    const decipher = crypto_1.default.createDecipheriv('des-ede3', keyBuffer, '');
    decipher.setAutoPadding(false);
    return Buffer.concat([decipher.update(cryptedData), decipher.final()]).toString();
}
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
function isXML(xml) {
    if (xml.startsWith('<?xml')) {
        return true;
    }
    else {
        return false;
    }
}
async function getFirmware(infoData, category, service, serviceID) {
    const infosRegex = /\<Distribution ID="FW".*MAC="(?<mac>[^"]*)".*URI="(?<url>[^"]*)".*\/\>/g;
    let infoMatch;
    while ((infoMatch = infosRegex.exec(infoData)) !== null) {
        const { mac, url } = infoMatch.groups;
        const fileNameRegex = url.match(/\/([^\/]*)\.(\w{3})$/);
        if (fileNameRegex === null) {
            console.error('解析文件名错误, Error parsing file name', service, url);
            continue;
        }
        const fileName = fileNameRegex[1];
        const extName = fileNameRegex[2];
        if (options.data[serviceID]?.services[service]?.includes(mac)) {
            console.error('已是最新, Already up to date', service, mac);
            continue;
        }
        else {
            let same = false;
            for (const service2 in options.data[serviceID]?.services) {
                if (options.data[serviceID].services[service2].includes(mac)) {
                    console.error(`与 ${service2} 相同, Same as ${service2}`, service, mac);
                    if (!fs_1.default.existsSync(`./firmware/${serviceID}/${service}`)) {
                        fs_1.default.mkdirSync(`./firmware/${serviceID}/${service}`);
                    }
                    fs_1.default.writeFileSync(`./firmware/${serviceID}/${service}/${fileName}.sameas${service2}.${mac}.${extName}`, fileName);
                    if (options.data[serviceID].services[service] === undefined) {
                        options.data[serviceID].services[service] = [mac];
                    }
                    else {
                        options.data[serviceID].services[service].push(mac);
                    }
                    same = true;
                    break;
                }
            }
            if (same) {
                continue;
            }
        }
        const fw = await webGet(url);
        if (fw === undefined) {
            console.error('下载固件错误, Error downloading firmware', service, url);
            continue;
        }
        const fwSHA1 = crypto_1.default.createHash('SHA1').update(fw).digest('hex');
        if (fwSHA1 !== mac) {
            console.error('固件SHA1错误, Firmware SHA1 error', service, mac);
            continue;
        }
        if (!fs_1.default.existsSync(`./firmware/${serviceID}/`)) {
            fs_1.default.mkdirSync(`./firmware/${serviceID}/`);
        }
        if (!fs_1.default.existsSync(`./firmware/${serviceID}/${service}`)) {
            fs_1.default.mkdirSync(`./firmware/${serviceID}/${service}`);
        }
        fs_1.default.writeFileSync(`./firmware/${serviceID}/${service}/${fileName}.${mac}.${extName}`, fw);
        if (options.data[serviceID] === undefined) {
            const lastID = parseInt(service.substring(5, 9));
            if (lastID > options.lastID) {
                options.lastID = lastID;
            }
            options.data[serviceID] = { category, services: {} };
            options.data[serviceID].services[service] = [mac];
        }
        else if (options.data[serviceID].services[service] === undefined) {
            options.data[serviceID].services[service] = [mac];
        }
        else {
            options.data[serviceID].services[service].push(mac);
        }
    }
    saveOptions();
}
