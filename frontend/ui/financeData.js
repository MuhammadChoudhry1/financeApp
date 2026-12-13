import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const API = 'http://localhost:5000/api/v1.0';

export async function ledgerRequest(path, options = {}) {
  const token = await AsyncStorage.getItem('token');
  if (!token) throw new Error('Log in again to access your records.');
  try {
    const { data } = await axios.request({
      ...options, url: `${API}${path}`, headers: { 'x-access-token': token },
    });
    return data;
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Could not reach the server. Please try again.');
  }
}

export async function readTransactions(token, resource) {
  const batchSize = 200;
  const transactions = [];
  for (let page = 1; ; page += 1) {
    const { data } = await axios.get(`${API}/${resource}`, {
      headers: { 'x-access-token': token },
      params: { pn: page, ps: batchSize },
    });
    transactions.push(...data);
    if (data.length < batchSize) break;
  }
  return transactions.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export async function readExpenseReport(token, path, empty) {
  const response = await axios.get(`${API}/expenses/${path}`, {
    headers: { 'x-access-token': token },
    validateStatus: (status) => status === 200 || status === 404,
  });
  return response.status === 404 ? empty : response.data;
}
