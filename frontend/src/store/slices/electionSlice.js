import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

// Async thunks
export const fetchElections = createAsyncThunk(
  'elections/fetchAll',
  async (params = {}, { rejectWithValue }) => {
    try {
      const { status = 'all', page = 1, limit = 10 } = params;
      const response = await api.get('/election', {
        params: { status, page, limit }
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const fetchElectionById = createAsyncThunk(
  'elections/fetchById',
  async (electionId, { rejectWithValue }) => {
    try {
      const response = await api.get(`/election/${electionId}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const fetchElectionResults = createAsyncThunk(
  'elections/fetchResults',
  async (electionId, { rejectWithValue }) => {
    try {
      const response = await api.get(`/election/${electionId}/results`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const fetchElectionStats = createAsyncThunk(
  'elections/fetchStats',
  async (electionId, { rejectWithValue }) => {
    try {
      const response = await api.get(`/election/${electionId}/stats`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

export const fetchLiveElectionData = createAsyncThunk(
  'elections/fetchLive',
  async (electionId, { rejectWithValue }) => {
    try {
      const response = await api.get(`/election/${electionId}/live`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  }
);

const electionSlice = createSlice({
  name: 'elections',
  initialState: {
    elections: [],
    currentElection: null,
    results: null,
    statistics: null,
    liveData: null,
    isLoading: false,
    error: null,
    pagination: {
      page: 1,
      limit: 10,
      total: 0,
      pages: 0
    }
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearCurrentElection: (state) => {
      state.currentElection = null;
    },
    clearResults: (state) => {
      state.results = null;
    },
    clearStatistics: (state) => {
      state.statistics = null;
    },
    clearLiveData: (state) => {
      state.liveData = null;
    },
    setPagination: (state, action) => {
      state.pagination = { ...state.pagination, ...action.payload };
    }
  },
  extraReducers: (builder) => {
    builder
      // Fetch all elections
      .addCase(fetchElections.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchElections.fulfilled, (state, action) => {
        state.isLoading = false;
        state.elections = action.payload.elections;
        state.pagination = action.payload.pagination || state.pagination;
      })
      .addCase(fetchElections.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })
      
      // Fetch election by ID
      .addCase(fetchElectionById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchElectionById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentElection = action.payload.election;
      })
      .addCase(fetchElectionById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })
      
      // Fetch election results
      .addCase(fetchElectionResults.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchElectionResults.fulfilled, (state, action) => {
        state.isLoading = false;
        state.results = action.payload;
      })
      .addCase(fetchElectionResults.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })
      
      // Fetch election statistics
      .addCase(fetchElectionStats.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchElectionStats.fulfilled, (state, action) => {
        state.isLoading = false;
        state.statistics = action.payload;
      })
      .addCase(fetchElectionStats.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })
      
      // Fetch live election data
      .addCase(fetchLiveElectionData.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchLiveElectionData.fulfilled, (state, action) => {
        state.isLoading = false;
        state.liveData = action.payload;
      })
      .addCase(fetchLiveElectionData.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      });
  },
});

export const {
  clearError,
  clearCurrentElection,
  clearResults,
  clearStatistics,
  clearLiveData,
  setPagination
} = electionSlice.actions;

export default electionSlice.reducer;
