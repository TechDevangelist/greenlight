import React from 'react'
import Ipc from '../lib/ipc'
import Image from 'next/image'

import Card from '../components/ui/card'
import Button from './ui/button'
import Loader from './ui/loader'
import Dialog from './ui/dialog'

import { useTranslation } from 'react-i18next'

interface AuthProps {
  signedIn: boolean;
  gamertag?: string;
  gamerpic?: string;
  gamerscore?: string;
  isLoading?: boolean;
}

function Auth({
    signedIn = false,
    gamertag,
    gamerpic,
    gamerscore,
    isLoading = false,
}: AuthProps) {
    const { t } = useTranslation()
    const [showLogoutDialog, setShowLogoutDialog] = React.useState(false)
    const [showClearDataDialog, setShowClearDataDialog] = React.useState(false)

    function startAuthFlow(){
        Ipc.send('app', 'login')
    }

    function logout(){
        setShowLogoutDialog(true)
    }

    function confirmLogout(){
        setShowLogoutDialog(false)
        Ipc.send('app', 'clearData')
    }

    function clearData(){
        setShowClearDataDialog(true)
    }

    return (
        <React.Fragment>
            <div id="component_auth">

                <div id="component_auth_modal">
                    { isLoading === false ?
                        <Card>
                            {signedIn === true ? (<div className="component_auth_profile_container">
                                <div className="component_auth_profile_gamerpic">
                                    <Image src={ gamerpic } className="component_auth_profile_gamerpic_img" alt={ gamertag } width='96' height='96'></Image>
                                </div>

                                <div className="component_auth_profile_userdetails">
                                    <h1>{ gamertag }</h1>
                                    <p>
                                        {t('auth.gamerscore')}: { gamerscore }
                                    </p>
                                    {/* <p>
                                        {t('auth.loggingIn')}
                                    </p> */}
                                    <Button label={t('auth.loginBtn')} className='btn-primary' onClick={ () => {
                                        startAuthFlow()
                                    } }></Button> &nbsp;
                                    <Button label={t('auth.logoutBtn')} className='btn' onClick={ () => {
                                        logout()
                                    } }></Button>
                                </div>

                            </div>) : (<div style={{
                                textAlign: 'center',
                                paddingBottom: '20px',
                            }}>
                                <h1>{t('auth.loginWithXbox')}</h1>
                                <p>
                                    {t('auth.pleaseAuthenticate')}
                                </p>
                                <Button label={t('auth.loginBtn')} className='btn-primary' onClick={ () => {
                                    startAuthFlow()
                                } }></Button> &nbsp;
                                <Button label={t('auth.clearDataBtn')} className='btn' onClick={ () => {
                                    clearData()
                                } }></Button>
                            </div>) }
                        </Card>:<Card><div style={{
                            textAlign: 'center',
                        }}><Loader></Loader><br /></div></Card>
                    }
                </div>
            </div>
            {showLogoutDialog && <Dialog message={t('auth.logoutQuestion')} onCancel={() => setShowLogoutDialog(false)}>
                <button className="btn" autoFocus onClick={() => setShowLogoutDialog(false)}>{t('dialog.cancel')}</button>
                <button className="btn btn-primary" onClick={confirmLogout}>{t('auth.logoutBtn')}</button>
            </Dialog>}
            {showClearDataDialog && <Dialog message={t('auth.clearDataQuestion')} onCancel={() => setShowClearDataDialog(false)}>
                <button className="btn" autoFocus onClick={() => setShowClearDataDialog(false)}>{t('dialog.cancel')}</button>
                <button className="btn btn-primary" onClick={() => {
                    setShowClearDataDialog(false)
                    Ipc.send('app', 'clearData')
                }}>{t('auth.clearDataBtn')}</button>
            </Dialog>}
        </React.Fragment>
    )
}

export default Auth
