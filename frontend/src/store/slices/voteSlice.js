import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

// Async thunks
export const castVote = createAsyncThunk(
  'votes/cast',
  async (voteData, { rejectWithValue }) => {
    try {
      const response = await api.post('/vote/cast', voteData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const fetchVoteHistory = createAsyncThunk(
  'votes/fetchHistory',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/vote/history');
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const verifyVote = createAsyncThunk(
  'votes/verify',
  async (voteHash, { rejectWithValue }) => {
    try {
      const response = await api.get(`/vote/verify/${voteHash}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

const voteSlice = createSlice({
  name: 'votes',
  initialState: {
    history: [],
    currentVote: null,
    isLoading: false,
    error: null,
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearVoteHistory: (state) => {
      state.history = [];
    },
  },
  extraReducers: (builder) => {
    builder
      // Cast vote
      .addCase(castVote.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(castVote.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentVote = action.payload.receipt;
      })
      .addCase(castVote.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })
      
      // Fetch vote history
      .addCase(fetchVoteHistory.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchVoteHistory.fulfilled, (state, action) => {
        state.isLoading = false;
        state.history = action.payload.votes;
      })
      .addCase(fetchVoteHistory.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })
      
      // Verify vote
      .addCase(verifyVote.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(verifyVote.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentVote = action.payload;
      })
      .addCase(verifyVote.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      });
  },
});

export const { clearError, clearVoteHistory } = voteSlice.actions;

export default voteSlice.reducer;
