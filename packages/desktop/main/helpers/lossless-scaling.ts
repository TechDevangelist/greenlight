import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export interface LosslessScalingStatus {
    losslessScalingInstalled: boolean
    deckyLsfgInstalled: boolean
    zerofgInstalled: boolean
    layerInstalled: boolean
    configPath: string
    wrapperPath: string
    libraryPath: string
    zerofgLibraryPaths: string[]
    losslessDllPath: string
    lsfgDllPath: string
    losslessScalingPaths: string[]
    source: 'decky' | 'lsfg' | 'zerofg' | 'installed' | 'none'
}

const existingDirectories = (directories:string[]) => directories.filter((directory) => {
    try {
        return fs.statSync(directory).isDirectory()
    } catch {
        return false
    }
})

const steamLibraryRoots = (home:string) => {
    const roots = [
        path.join(home, '.steam', 'steam'),
        path.join(home, '.local', 'share', 'Steam'),
        path.join(home, '.var', 'app', 'com.valvesoftware.Steam', '.local', 'share', 'Steam'),
        '/run/media/mmcblk0p1',
        '/run/media',
        '/media',
        '/mnt',
    ]
    const discovered = existingDirectories(roots)

    for(const mountRoot of ['/run/media', '/media', '/mnt']) {
        for(const mount of existingDirectories([mountRoot])) {
            try {
                for(const child of fs.readdirSync(mount, { withFileTypes: true })) {
                    if(child.isDirectory()) discovered.push(path.join(mount, child.name))
                }
            } catch {}
        }
    }

    for(const root of [...discovered]) {
        for(const libraryFile of [
            path.join(root, 'steamapps', 'libraryfolders.vdf'),
            path.join(root, 'config', 'libraryfolders.vdf'),
            path.join(root, 'steamapps', 'common'),
        ]) {
            if(!fs.existsSync(libraryFile)) continue
            if(path.extname(libraryFile) !== '.vdf') continue
            try {
                const content = fs.readFileSync(libraryFile, 'utf8')
                for(const match of content.matchAll(/"path"\s+"([^"]+)"/gi)) {
                    const libraryPath = match[1].replace(/\\\\/g, '\\')
                    if(fs.existsSync(libraryPath)) discovered.push(libraryPath)
                }
            } catch {}
        }
    }
    return Array.from(new Set(discovered))
}

export const getLosslessScalingStatus = ():LosslessScalingStatus => {
    const home = process.env.HOME || os.homedir()
    const libraryRoots = steamLibraryRoots(home)
    const losslessScalingPaths:string[] = []

    for(const root of libraryRoots) {
        const candidates = [
            path.join(root, 'steamapps', 'common', 'Lossless Scaling'),
            path.join(root, 'steamapps', 'common', 'LosslessScaling'),
        ]
        for(const candidate of candidates) {
            if(fs.existsSync(candidate)) losslessScalingPaths.push(candidate)
        }
    }

    const configDir = path.join(home, '.config', 'lsfg-vk')
    const configPath = path.join(configDir, 'conf.toml')
    const wrapperPath = path.join(home, '.lsfg')
    const libraryDir = path.join(home, '.local', 'lib')
    const libraryPath = path.join(libraryDir, 'liblsfg-vk-layer.so')
    const layerJson = path.join(home, '.local', 'share', 'vulkan', 'implicit_layer.d', 'VkLayer_LSFGVK_frame_generation.json')
    const deckyPluginPaths = [
        path.join(home, 'homebrew', 'plugins', 'decky-lsfg-vk'),
        path.join(home, 'homebrew', 'plugins', 'Decky LSFG-VK'),
    ]
    const deckyPluginInstalled = deckyPluginPaths.some((candidate) => fs.existsSync(candidate))

    const deckyLsfgInstalled =
        fs.existsSync(libraryPath) &&
        fs.existsSync(layerJson) &&
        fs.existsSync(configPath) &&
        (deckyPluginInstalled || fs.existsSync(wrapperPath))

    const losslessScalingInstalled = losslessScalingPaths.length > 0
    const layerInstalled = deckyLsfgInstalled
    let losslessDllPath = ''
    let lsfgDllPath = ''
    for(const losslessPath of losslessScalingPaths) {
        const candidates = [
            path.join(losslessPath, 'Lossless.dll'),
            path.join(losslessPath, 'lossless.dll'),
            path.join(losslessPath, 'lsfg-vk.dll'),
            path.join(losslessPath, 'LSFG-VK.dll'),
        ]
        for(const candidate of candidates) {
            if(!fs.existsSync(candidate)) continue
            if(/lossless\.dll$/i.test(candidate)) losslessDllPath ||= candidate
            if(/lsfg-vk\.dll$/i.test(candidate)) lsfgDllPath ||= candidate
        }
    }

    const zerofgLibraryPaths:string[] = []
    for(const candidate of [
        path.join(home, '.local', 'lib', 'libzerofg.so'),
        path.join(home, '.local', 'lib', 'libzerofg-host.so'),
        '/usr/local/lib/libzerofg.so',
        '/usr/local/lib/libzerofg-host.so',
        '/opt/zerofg/lib/libzerofg.so',
        '/var/lib/zerofg/lib/libzerofg.so',
    ]) {
        if(fs.existsSync(candidate)) zerofgLibraryPaths.push(candidate)
    }
    for(const candidate of [
        path.join(home, '.local', 'share', 'zerofg'),
        path.join(home, '.config', 'zerofg'),
        '/opt/zerofg',
        '/var/lib/zerofg',
    ]) {
        if(fs.existsSync(candidate)) zerofgLibraryPaths.push(candidate)
    }
    const zerofgInstalled = zerofgLibraryPaths.length > 0

    return {
        losslessScalingInstalled,
        deckyLsfgInstalled,
        zerofgInstalled,
        layerInstalled,
        configPath,
        wrapperPath,
        libraryPath,
        losslessDllPath,
        lsfgDllPath,
        zerofgLibraryPaths,
        losslessScalingPaths,
        source: deckyLsfgInstalled ? 'decky'
            : losslessScalingInstalled ? 'lsfg'
            : zerofgInstalled ? 'zerofg'
            : 'none',
    }
}
