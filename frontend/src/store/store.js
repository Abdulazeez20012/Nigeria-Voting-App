import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import electionReducer from './slices/electionSlice';
import voteReducer from './slices/voteSlice';
import uiReducer from './slices/uiSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    elections: electionReducer,
    votes: voteReducer,
    ui: uiReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST'],
      },
    }),
  devTools: process.env.NODE_ENV !== 'production',
});

export default store;
