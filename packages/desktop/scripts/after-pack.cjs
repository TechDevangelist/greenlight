const fs = require('node:fs/promises')
const path = require('node:path')

module.exports = async function afterPack(context) {
    const executable = path.join(context.appOutDir, context.packager.executableName)
    await fs.rename(executable, `${executable}.real`)
    await fs.copyFile(path.join(__dirname, 'handheld-launch.sh'), executable)
    await fs.chmod(executable, 0o755)
    await fs.copyFile(path.join(__dirname, 'handheld-fontconfig.py'), path.join(context.appOutDir, 'handheld-fontconfig.py'))
}
