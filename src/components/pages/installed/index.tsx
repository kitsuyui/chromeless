/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import AddIcon from '@mui/icons-material/Add';
import LanguageIcon from '@mui/icons-material/Language';
import SearchIcon from '@mui/icons-material/Search';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { List, type ListImperativeAPI, type RowComponentProps } from 'react-window';
import { ROUTE_INSTALLED } from '../../../constants/routes';
import { useNavigation } from '../../../contexts/navigation';
import { getSharedAppIds } from '../../../invokers';
import type store from '../../../state';
import type { RootState } from '../../../state';
import { getBrowserInstanceAppIds } from '../../../state/app-management/selectors';
import { updateScrollOffset as saveBrowserScroll } from '../../../state/browsers/actions';
import { open as openCreate } from '../../../state/dialog-create-custom-app/actions';
import { updateScrollOffset as saveAppScroll, updateQuery } from '../../../state/installed/actions';
import { AppAutomation, type AutomationApp } from '../../dialogs/app-automation';
import AppCard from '../../shared/app-card';
import EnhancedAppBar from '../../shared/enhanced-app-bar';
import SearchBox from './search-box';
import Toolbar from './toolbar';

type RowData = {
  ids: string[];
  shared: Set<string> | null;
  onManage: (app: AutomationApp) => void;
};

const AppRow = ({
  ariaAttributes,
  index,
  style,
  ids,
  shared,
  onManage,
}: RowComponentProps<RowData>) => {
  const id = ids[index];
  return (
    <div {...ariaAttributes} style={style}>
      <AppCard key={id} id={id} shared={shared?.has(id)} onManage={onManage} />
    </div>
  );
};

// One read per library, including changes made by the CLI. Never request a URL here.
const useSharedApps = () => {
  const [shared, setShared] = useState<Set<string> | null>(null);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    try {
      const ids = await getSharedAppIds();
      if (current === generation.current) setShared(new Set(ids));
    } catch {
      if (current === generation.current) setShared(null);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (document.hasFocus()) void refresh();
    }, 5000);
    window.addEventListener('focus', refresh);
    return () => {
      generation.current++;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);
  return { shared, refresh };
};

const allAppIds = (state: RootState) =>
  state.installed.filteredSortedAppIds ?? state.appManagement.sortedAppIds;

const EmptyLibrary = ({
  activeQuery,
  browsersOnly,
}: {
  activeQuery: string;
  browsersOnly: boolean;
}) => {
  const dispatch = useDispatch<typeof store.dispatch>();
  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1,
        textAlign: 'center',
      }}
    >
      {activeQuery ? (
        <SearchIcon color="action" fontSize="large" />
      ) : (
        <LanguageIcon color="primary" fontSize="large" />
      )}
      <Typography variant="h6">
        {activeQuery ? 'No matches' : browsersOnly ? 'No browsers yet' : 'Create your first app'}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 390 }}>
        {activeQuery
          ? 'Try a different name or site.'
          : 'Use a site app for one website or a browser for several sites. Name it after the account you plan to use.'}
      </Typography>
      {activeQuery && <Button onClick={() => dispatch(updateQuery(''))}>Clear search</Button>}
    </Box>
  );
};

const AppLibrary = ({ browsersOnly }: { browsersOnly: boolean }) => {
  const dispatch = useDispatch<typeof store.dispatch>();
  const { changeRoute } = useNavigation();
  const ids = useSelector<RootState, string[]>(browsersOnly ? getBrowserInstanceAppIds : allAppIds);
  const scanning = useSelector((state: RootState) => state.appManagement.scanning);
  const { activeQuery, query, isSearching } = useSelector((state: RootState) => state.installed);
  const offset = useSelector((state: RootState) =>
    browsersOnly ? state.browsers.scrollOffset : state.installed.scrollOffset,
  );
  const { shared, refresh } = useSharedApps();
  const [selected, setSelected] = useState<AutomationApp | null>(null);
  const list = useRef<ListImperativeAPI>(null);
  const scrollTop = useRef(offset);
  const loading = scanning || isSearching;
  const hasRows = ids.length > 0;

  useLayoutEffect(() => {
    const element = list.current?.element;
    if (element) element.scrollTop = scrollTop.current;
  }, [loading, hasRows]);
  useEffect(
    () => () => {
      dispatch((browsersOnly ? saveBrowserScroll : saveAppScroll)(scrollTop.current));
    },
    [browsersOnly, dispatch],
  );

  const create = (urlDisabled: boolean) => {
    if (browsersOnly && !urlDisabled) changeRoute(ROUTE_INSTALLED);
    if (query) dispatch(updateQuery(''));
    dispatch(openCreate({ urlDisabled }));
  };

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <EnhancedAppBar
        center={
          <Box sx={{ maxWidth: 440, mx: 'auto', display: 'flex' }}>
            <SearchBox />
          </Box>
        }
      />
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          flex: 1,
          px: 2.5,
          pb: 2,
          width: '100%',
          maxWidth: 1080,
          mx: 'auto',
          boxSizing: 'border-box',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pt: 2.5, pb: 0.5 }}>
          <Typography variant="h5" component="h1" sx={{ flex: 1, fontWeight: 600 }}>
            {browsersOnly ? 'Browsers' : 'All apps'}
          </Typography>
          <Button variant="outlined" startIcon={<LanguageIcon />} onClick={() => create(true)}>
            New browser
          </Button>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => create(false)}>
            New site app
          </Button>
        </Box>
        <Typography variant="body2" color="text.secondary">
          {browsersOnly
            ? 'Each browser opens with tabs and its own profile.'
            : 'Each app has its own profile. Share only the one you want Playwright to use.'}
        </Typography>
        <Toolbar count={ids.length} browsersOnly={browsersOnly} onRefresh={refresh} />
        <Box sx={{ flex: 1, minHeight: 0 }}>
          {loading ? (
            <Box sx={{ display: 'grid', placeItems: 'center', height: '100%' }}>
              <CircularProgress size={26} />
            </Box>
          ) : hasRows ? (
            <List
              listRef={list}
              rowCount={ids.length}
              rowHeight={84}
              rowComponent={AppRow}
              rowProps={{ ids, shared, onManage: setSelected }}
              onScroll={(event) => {
                scrollTop.current = event.currentTarget.scrollTop;
              }}
              style={{ height: '100%' }}
            />
          ) : (
            <EmptyLibrary activeQuery={activeQuery} browsersOnly={browsersOnly} />
          )}
        </Box>
      </Box>
      {selected && (
        <AppAutomation
          key={selected.id}
          app={selected}
          onClose={() => {
            setSelected(null);
            void refresh();
          }}
        />
      )}
    </Box>
  );
};

export default AppLibrary;
