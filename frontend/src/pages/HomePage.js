import React, { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  Container,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  Box,
  Paper,
  Chip,
  Stack,
  useTheme,
} from '@mui/material';
import {
  HowToVote,
  Security,
  TrendingUp,
  VerifiedUser,
  Groups,
  Lock,
} from '@mui/icons-material';
import { fetchElections } from '../store/slices/electionSlice';

const HomePage = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const dispatch = useDispatch();
  const { elections, isLoading } = useSelector((state) => state.elections);
  const { isAuthenticated } = useSelector((state) => state.auth);

  useEffect(() => {
    // Fetch active elections on component mount
    dispatch(fetchElections({ status: 'active' }));
  }, [dispatch]);

  const activeElections = elections.filter(election => 
    election.isActive && new Date() >= new Date(election.startDate) && new Date() <= new Date(election.endDate)
  );

  const upcomingElections = elections.filter(election => 
    election.isActive && new Date() < new Date(election.startDate)
  );

  const features = [
    {
      icon: <Security sx={{ fontSize: 40, color: theme.palette.primary.main }} />,
      title: t('features.security'),
      description: t('features.securityDesc'),

  
