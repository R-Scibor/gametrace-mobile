import type { NavigatorScreenParams } from '@react-navigation/native';
import type { EnrichmentStatus, LibraryFilter, SessionStatus } from '../types/api';

export type AddSessionParams = {
    gameId?: number;
    gameName?: string;
    date?: string | null;
    startTime?: string | null;
    endTime?: string | null;
    note?: string;
};

export type GameDetailParams = {
    gameId: number;
    gameName?: string;
    coverImageUrl?: string | null;
    enrichmentStatus?: EnrichmentStatus;
    isAccepted?: boolean | null;
    isIgnored?: boolean;
    fromTab?: 'Dashboard' | 'Stats';
};

export type LibraryStackParamList = {
    LibraryList: { filter?: LibraryFilter } | undefined;
    GameDetail: GameDetailParams;
};

export type SettingsStackParamList = {
    SettingsMain: undefined;
    Trash: undefined;
};

export type TabParamList = {
    Dashboard: undefined;
    Library: NavigatorScreenParams<LibraryStackParamList> | undefined;
    AddSession: AddSessionParams | undefined;
    Stats: undefined;
    Settings: NavigatorScreenParams<SettingsStackParamList> | undefined;
};

export type RootStackParamList = {
    Welcome: undefined;
    OfficialPolicy: undefined;
    CustomServer: undefined;
    Auth: undefined;
    Main: NavigatorScreenParams<TabParamList> | undefined;
    EditSession: { sessionId: number; status: SessionStatus };
    Voice: undefined;
    DeleteAccount: undefined;
    DeletionScheduled: undefined;
    PendingDeletion: undefined;
};

// Makes useNavigation()/navigate() typed against the root stack everywhere,
// so nested tab/stack screens can push root routes (EditSession, Voice, DeleteAccount).
declare global {
    namespace ReactNavigation {
        interface RootParamList extends RootStackParamList {}
    }
}
