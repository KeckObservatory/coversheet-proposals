import { createContext, useContext } from 'react';
import { get_user_info, UserInfo } from './api/api_root.tsx';
import { isStaffEmail } from './coversheet/coversheet_utils.ts';
import { config } from './config.tsx';

// isStaff and isAdmin only decide what the UI shows; the API checks them again.
export interface CurrentUser {
    info: UserInfo,
    isStaff: boolean, // may propose Engineering programs
    isAdmin: boolean,
}

export const NOT_LOGGED_IN = 'Not logged in'

export const fullName = (user: { FirstName: string, LastName: string }): string => `${user.FirstName} ${user.LastName}`

export const load_current_user = async (): Promise<CurrentUser> => {
    const info = await get_user_info().catch((err) => {
        console.error('userinfo request failed', config.userinfo_url, err)
        return undefined
    })
    if (!info || info.status !== 'GOOD' || !info.Id) {
        if (info) console.error('userinfo says not logged in', info)
        throw new Error(NOT_LOGGED_IN)
    }
    if (config.mock_api || config.mock_routes.length > 0) {
        const { setMockUser } = await import('./api/mock_api.tsx')
        setMockUser(info)
    }
    return { info, isStaff: isStaffEmail(info.Email), isAdmin: !!info.admin }
}

export const UserContext = createContext<CurrentUser | undefined>(undefined)

export const useUser = (): CurrentUser => {
    const user = useContext(UserContext)
    if (!user) throw new Error('useUser must be used inside UserContext')
    return user
}
