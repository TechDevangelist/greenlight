import React from 'react'
import Link from 'next/link'
import Ipc from '../lib/ipc'
import { useTranslation } from 'react-i18next'
import Dialog from './ui/dialog'

// import { ipcRenderer } from 'electron'

interface HeaderProps {
  hidden?: boolean;
  gamertag: string;
  level: number;
}

function Header({
    hidden = false,
    gamertag,
    level = 0,
}: HeaderProps) {
    const { t } = useTranslation()

    // console.log('level:', level)
    const [activeIndex, setActiveIndex] = React.useState(0);
    const [headerLinks, setHeaderLinks] = React.useState([]);
    const [showQuitDialog, setShowQuitDialog] = React.useState(false)

    function createLinks(level){
        return (level > 1) ? [
            {
                name: t('header.myConsoles'),
                title: t('header.viewConsoles'),
                url: '/home',
                active: false,
            }, {
                name: t('header.xCloudLibrary'),
                title: t('header.browseXCloudLibrary'),
                url: '/xcloud/home',
                active: false,
                // },{
                //   name: 'Debug',
                //   title: 'Debug page',
                //   url: '/debug'
            }, {
                name: t('header.settings'),
                title: t('header.changeSettings'),
                url: '/settings/home',
                active: false,
            }, {
                name: gamertag,
                title: t('header.viewProfile'),
                url: '/profile',
                active: false,
            },
        ] : [
            {
                name: t('header.myConsoles'),
                title: t('header.viewConsoles'),
                url: '/home',
                active: false,
            }, {
                name: t('header.settings'),
                title: t('header.changeSettings'),
                url: '/settings/home',
                active: false,
            }, {
                name: gamertag,
                title: t('header.viewProfile'),
                url: '/profile',
                active: false,
            },
        ]
    }

    function setMenuActive(id) {
        setActiveIndex(id);
    }

    function drawMenu() {
        return headerLinks.map((link, idx) => (
            <li key={idx}>
                <Link legacyBehavior href={link.url} key={link.url}>
                    <a title={link.title} onClick={() => setMenuActive(idx)} className={idx === activeIndex ? 'active' : ''}>{link.name}</a>
                </Link>
            </li>
        ));
    }

    function confirmQuit() {
        if(window.Greenlight.isWebUI() === true)
            return

        setShowQuitDialog(true)
    }

    React.useEffect(() => {
        if (!isNaN(level)) {
            const links = createLinks(level).map((link, idx) => ({ ...link, active: idx === activeIndex }));
            setHeaderLinks(links);
        }
    }, [level, t, activeIndex]);

    return (
        <React.Fragment>
            <div id="component_header" className={hidden === true ? 'disabled' : ''}>
                <a onClick={ confirmQuit } id="actionBarLogo" title={t('header.home')}>
                    <i className="fa-brands fa-xbox"></i>
                </a>

                <ul className="menu">
                    { drawMenu() }
                </ul>
            </div>
            {showQuitDialog && <Dialog message={t('header.quitQuestion')} onCancel={() => setShowQuitDialog(false)}>
                <button className="btn" autoFocus onClick={() => setShowQuitDialog(false)}>{t('dialog.cancel')}</button>
                <button className="btn btn-primary" onClick={() => Ipc.send('app', 'quit')}>{t('dialog.quit')}</button>
            </Dialog>}
        </React.Fragment>
    )
}

export default Header
