import React, { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RecordsPage } from '../ui/Records';
import ContributionDialog from '../ui/ContributionDialog';
import { readTransactions } from '../ui/financeData';
import SavingGoalItem from './components/SavingGoals/SavingGoalItem'; // Import SavingGoalItem
import SavingGoalForm from './components/SavingGoals/SavingGoalForm'; // Import SavingGoalForm

const App = () => {
  const [loading, setLoading] = useState(true);
  const [goalForContribution, setGoalForContribution] = useState(null);
  const [failed, setFailed] = useState(false);
  const [savingGoals, setSavingGoals] = useState([]);
  const [formValues, setFormValues] = useState({ description: '', amount: '', category: '', status: 'save' });
  const [editingId, setEditingId] = useState(null);
  const [showInputExpense, setShowInputExpense] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  const fetchSavingGoals = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const token = await AsyncStorage.getItem('token');
      setSavingGoals(await readTransactions(token, 'saving_goals'));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleAddOrUpdateSavingGoal = async () => {
    const { description, amount, category, status } = formValues;

    if (!description || !amount || !category) {
      Alert.alert('Error', 'All fields are required.');
      return;
    }

    if (isNaN(parseFloat(amount))) {
      Alert.alert('Error', 'Amount must be a number.');
      return;
    }

    const allowedStatuses = ['save', 'ongoing', 'completed'];
    if (!allowedStatuses.includes(status)) {
      Alert.alert('Error', 'Invalid status value.');
      return;
    }

    const savingGoalData = {
      description,
      amount: parseFloat(amount),
      category,
      status,
    };

    const url = editingId ? `http://localhost:5000/api/v1.0/saving_goals/${editingId}` : 'http://localhost:5000/api/v1.0/saving_goals';
    const method = editingId ? 'PUT' : 'POST';

    try {
      const token = await AsyncStorage.getItem('token'); // Ensure token is retrieved
      if (!token) {
        throw new Error('Authentication token is missing.');
      }

      const response = await fetch(url, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          'x-access-token': token, // Include token in headers
        },
        body: JSON.stringify(savingGoalData),
      });

      if (response.ok) {
        fetchSavingGoals();
        resetForm();
      } else {
        const errorData = await response.json();
        Alert.alert('Error', errorData.error || 'Failed to save saving goal.');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to save saving goal.');
    }
  };

  const handleDeleteSavingGoal = async (id) => {
    try {
      const token = await AsyncStorage.getItem('token'); // Ensure token is retrieved
      if (!token) {
        throw new Error('Authentication token is missing.');
      }

      const response = await fetch(`http://localhost:5000/api/v1.0/saving_goals/${id}`, {
        method: 'DELETE',
        headers: { 'x-access-token': token }, // Include token in headers
      });

      if (response.ok) {
        setSavingGoals((current) => current.filter((goal) => goal.id !== id));
      } else {
        Alert.alert('Error', 'Failed to delete saving goal.');
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred while deleting the saving goal.');
    }
  };

  const handleEditSavingGoal = (goal) => {
    setFormValues({
      description: goal.description,
      amount: goal.amount.toString(),
      category: goal.category,
      status: goal.status,
    });
    setEditingId(goal.id);
    setShowEditModal(true);
  };

  const resetForm = () => {
    setFormValues({ description: '', amount: '', category: '', status: 'save' });
    setEditingId(null);
    setShowInputExpense(false);
    setShowEditModal(false);
  };

  useFocusEffect(useCallback(() => {
    fetchSavingGoals();
  }, [fetchSavingGoals]));

  return (
    <RecordsPage
      title="Saving goals"
      description="Keep your savings targets and their status in one place."
      action="Add saving goal"
      onAdd={() => setShowInputExpense(true)}
      records={savingGoals}
      loading={loading}
      failed={failed}
      onRetry={fetchSavingGoals}
      empty={{ icon: 'flag', title: 'No saving goals yet', detail: 'Add a goal for something you want to save for.' }}
      renderItem={({ item }) => (
        <SavingGoalItem item={item} onDelete={() => handleDeleteSavingGoal(item.id)} onEdit={() => handleEditSavingGoal(item)}
          onContribute={() => setGoalForContribution(item)} />
      )}
    >
      {goalForContribution && (
        <ContributionDialog goal={goalForContribution} onClose={() => setGoalForContribution(null)} onChange={fetchSavingGoals} />
      )}
      {showInputExpense && (
        <SavingGoalForm
          title="Add saving goal"
          values={formValues}
          onChange={setFormValues}
          onSubmit={handleAddOrUpdateSavingGoal}
          onCancel={resetForm}
        />
      )}

      {showEditModal && (
        <SavingGoalForm
          title="Edit saving goal"
          values={formValues}
          onChange={setFormValues}
          onSubmit={handleAddOrUpdateSavingGoal}
          onCancel={resetForm}
        />
      )}
    </RecordsPage>
  );
};

export default App;
