import axios from 'axios'
import electron from 'electron'
import { compare } from 'compare-versions'
import gh from 'github-url-to-object'
import pkg from '../../package.json'
import i18n from 'i18next'
import type { AppDialogText } from './app-dialogs'
import type Application from '../application'

// Base code below from https://github.com/ankurk91/electron-update-notifier. Credits to @ankurk91.

interface Options {
  repository?: string;
  token?: string;
  debug?: boolean;
  silent?: boolean;
  prereleases?: boolean;
}

interface GithubReleaseObject {
  tag_name: string;
  body: string;
  html_url: string;
}

export const defaultOptions: Options = {
    debug: false, // force run in development
    silent: true,
    prereleases: false,
}

export function setUpdateNotification(options: Options = defaultOptions, logger: Application) {
    const withDefaults = Object.assign(defaultOptions, options)

    // The update check runs detached from the caller, so log any error it may raise.
    const runUpdateCheck = () => {
        checkForUpdates(withDefaults, logger).catch((error) => {
            console.error(error)
            logger.log('updater', __filename+'[setUpdateNotification()] Error while checking for updates:', error)
        })
    }

    if (electron.app.isReady()) {
        runUpdateCheck()
    } else {
        electron.app.on('ready', runUpdateCheck)
    }
}

export async function checkForUpdates({repository, token, debug, silent, prereleases}: Options = defaultOptions, logger: Application) {
    logger.log('updater', __filename+'[checkForUpdates()] Running updater...', electron.app.isPackaged, debug)
    if (!electron.app.isPackaged && !debug){
        logger.log('updater', __filename+'[checkForUpdates()] Not checking for updates because app is not packaged.')
        return
    }

    if (!repository) {
    // const pkg = require(path.join(electron.app.getAppPath(), 'package.json'))
        const ghObj = gh(pkg.repository)

        if (!ghObj) {
            throw new Error(i18n.t('errors.repositoryNotFound'))
        }

        repository = ghObj.user + '/' + ghObj.repo
    }

    let latestRelease: null | GithubReleaseObject = null

    try {
        logger.log('updater', __filename+'[checkForUpdates()] Checking for updates on GitHub:', `https://api.github.com/repos/${repository}/releases`)
        const {data: releases} = await axios.get(`https://api.github.com/repos/${repository}/releases`,
            {
                headers: token ? {authorization: `token ${token}`} : {},
            },
        )

        for(const release in releases){
            if(releases[release].prerelease === prereleases){
                latestRelease = releases[release] as GithubReleaseObject
                break
            }
        }

    } catch (error) {
        console.error(error)
        logger.log('updater', __filename+'[checkForUpdates()] Error while checking for updates:', error)

        if (!silent) {
            showDialog([{ key: 'updater.unableToCheckForUpdates' }], logger)
        }
    }

    if (!latestRelease) return

    if (compare(latestRelease.tag_name, electron.app.getVersion(), '>')) {
        logger.log('updater', __filename+'[checkForUpdates()] New version found:', latestRelease.tag_name)
        showUpdateDialog(latestRelease, logger)
    } else {
        logger.log('updater', __filename+'[checkForUpdates()] Application is newest version. Current version:', electron.app.getVersion(), 'Newest version:', latestRelease.tag_name )
        if (!silent) {
            showDialog([
                { key: 'updater.alreadyOnLatestVersion' }, { text: ' ' + electron.app.getVersion() + '. ' },
                { key: 'updater.newestVersion' }, { text: ' ' + latestRelease.tag_name },
            ], logger)
        }
    }
}

export function showUpdateDialog(release: GithubReleaseObject, application: Application) {
    application._dialogs.show({
        message: [
            { key: 'updater.newReleaseAvailable' }, { text: '\n\n' },
            { key: 'updater.installedVersion' }, { text: ' ' + electron.app.getVersion() + '\n' },
            { key: 'updater.latestVersion' }, { text: ' ' + release.tag_name + '\n\n' + release.body },
        ],
        buttons: ['updater.downloadBtn', 'updater.laterBtn'],
        defaultId: 0,
        cancelId: 1,
    })
        .then(response => {
            if (response === 0) {
                setImmediate(() => {
                    electron.shell.openExternal(release.html_url)
                })
            }
        })
        .catch((error) => {
            throw new Error(error)
        })
}

const showDialog = (detail: AppDialogText[], application: Application) => {
    application._dialogs.show({
        message: [{ key: 'updater.updateChecker' }, { text: '\n\n' }, ...detail],
        buttons: ['updater.closeBtn'],
        defaultId: 0,
        cancelId: 0,
    })
}