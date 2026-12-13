import React, { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RecordsPage } from '../ui/Records';
import { readTransactions } from '../ui/financeData';
import IncomeItem from './components/Income/IncomeItem'; // Import IncomeItem
import IncomeForm from './components/Income/IncomeForm'; // Import IncomeForm

const IncomeDocumentation = () => {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [incomeList, setIncomeList] = useState([]);
  const [newIncome, setNewIncome] = useState({ name: '', amount: '' });
  const [currentEdit, setCurrentEdit] = useState({ name: '', amount: '' });
  const [isAddModalVisible, setAddModalVisible] = useState(false);
  const [isEditModalVisible, setEditModalVisible] = useState(false);

  const fetchIncomeData = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const token = await AsyncStorage.getItem('token');
      setIncomeList(await readTransactions(token, 'salaries'));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    fetchIncomeData();
  }, [fetchIncomeData]));

  const deleteIncome = async (id) => {
    try {
      const token = await AsyncStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/v1.0/salaries/${id}`, {
        method: 'DELETE',
        headers: { 'x-access-token': token },
      });
      if (response.ok) {
        setIncomeList((current) => current.filter((income) => income.id !== id));
      } else {
        Alert.alert('Error', 'Failed to delete income.');
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred while deleting the income.');
    }
  };

  const toggleEditModal = (income) => {
    setCurrentEdit(income);
    setEditModalVisible(true);
  };

  const saveIncomeEdit = async (id) => {
    if (!currentEdit.name || !currentEdit.amount) {
      Alert.alert('Error', 'All fields are required.');
      return;
    }

    try {
      const token = await AsyncStorage.getItem('token');
      const formData = new URLSearchParams();
      formData.append('name', currentEdit.name);
      formData.append('amount', parseFloat(currentEdit.amount));

      const response = await fetch(`http://localhost:5000/api/v1.0/salaries/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'x-access-token': token,
        },
        body: formData.toString(),
      });

      if (response.ok) {
        await fetchIncomeData();
        setEditModalVisible(false);
      } else {
        Alert.alert('Error', 'Failed to update income.');
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred while updating the income.');
    }
  };

  const addIncome = async () => {
    if (!newIncome.name || !newIncome.amount) {
      Alert.alert('Error', 'Name and amount are required.');
      return;
    }

    try {
      const token = await AsyncStorage.getItem('token');
      const formData = new URLSearchParams();
      formData.append('name', newIncome.name);
      formData.append('amount', parseFloat(newIncome.amount));
      formData.append('date', new Date().toISOString());

      const response = await fetch('http://localhost:5000/api/v1.0/salaries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'x-access-token': token,
        },
        body: formData.toString(),
      });

      if (response.ok) {
        const result = await response.json();
        const newIncomeEntry = {
          ...newIncome,
          amount: parseFloat(newIncome.amount),
          id: result.id,
          date: result.date,
        };
        setIncomeList((current) => [newIncomeEntry, ...current]);
        setNewIncome({ name: '', amount: '' });
        setAddModalVisible(false);
      } else {
        Alert.alert('Error', 'Failed to add income.');
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred while adding the income.');
    }
  };

  return (
    <RecordsPage
      title="Income"
      description="Track your pay and other sources of income."
      action="Add income"
      onAdd={() => setAddModalVisible(true)}
      records={incomeList}
      loading={loading}
      failed={failed}
      onRetry={fetchIncomeData}
      filterBy="transaction"
      empty={{ icon: 'trending-up', title: 'No income yet', detail: 'Add your first source of income to get started.' }}
      renderItem={({ item }) => (
        <IncomeItem item={item} onDelete={() => deleteIncome(item.id)} onEdit={() => toggleEditModal(item)} />
      )}
    >
      {isAddModalVisible && (
        <IncomeForm
          title="Add income"
          values={newIncome}
          onChange={setNewIncome}
          onSubmit={addIncome}
          onCancel={() => setAddModalVisible(false)}
        />
      )}

      {isEditModalVisible && (
        <IncomeForm
          title="Edit income"
          values={currentEdit}
          onChange={setCurrentEdit}
          onSubmit={() => saveIncomeEdit(currentEdit.id)}
          onCancel={() => setEditModalVisible(false)}
        />
      )}
    </RecordsPage>
  );
};

export default IncomeDocumentation;
