'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { AppLayout } from '@/components/layout/AppLayout';
import { TaskAttachments } from '@/components/staff/TaskAttachments';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  CheckCircle, Clock, AlertTriangle, Calendar,
  Play, Check, X, Loader2
} from 'lucide-react';

interface Task {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  category: string;
  dueDate: string | null;
  workArea: string | null;
  estimatedHours: number | null;
  assigner: {
    name: string;
  };
}

export default function MyTasksPage() {
  const { data: session } = useSession();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showCompletionDialog, setShowCompletionDialog] = useState(false);

  useEffect(() => {
    fetchMyTasks();
  }, []);

  const fetchMyTasks = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/staff/tasks');
      if (response.ok) {
        const data = await response.json();
        setTasks(data.tasks || []);
      }
    } catch (err) {
      console.error('Error fetching tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  const updateTaskStatus = async (taskId: string, newStatus: string) => {
    try {
      const response = await fetch(`/api/staff/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      if (response.ok) {
        fetchMyTasks();
      }
    } catch (err) {
      console.error('Error updating task:', err);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'URGENT': return 'destructive';
      case 'HIGH': return 'default';
      case 'MEDIUM': return 'secondary';
      case 'LOW': return 'outline';
      default: return 'secondary';
    }
  };

  const getCategoryIcon = (category: string) => {
    const icons: Record<string, string> = {
      INVENTORY: '📦',
      CUSTOMER_SERVICE: '💬',
      MAINTENANCE: '🔧',
      DELIVERY: '🚚',
      STOCKING: '📥',
      CLEANING: '🧹',
      PLANT_CARE: '🌱',
      ORDERING: '📋',
      ADMINISTRATIVE: '📊',
      GENERAL: '📌',
    };
    return icons[category] || '📌';
  };

  const isOverdue = (dueDate: string | null) => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date();
  };

  const activeTasks = tasks.filter(t => t.status !== 'COMPLETED' && t.status !== 'CANCELLED');
  const completedTasks = tasks.filter(t => t.status === 'COMPLETED');

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">My Tasks</h1>
          <p className="text-muted-foreground">
            {activeTasks.length} active task{activeTasks.length !== 1 ? 's' : ''}
          </p>
        </div>

        {loading ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Loader2 className="h-12 w-12 animate-spin mx-auto" />
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Active Tasks */}
            {activeTasks.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold mb-4">Active Tasks</h2>
                <div className="space-y-3">
                  {activeTasks.map(task => (
                    <Card key={task.id} className={isOverdue(task.dueDate) ? 'border-red-300' : ''}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="text-lg">{getCategoryIcon(task.category)}</span>
                              <h3 className="font-semibold">{task.title}</h3>
                            </div>
                            {task.description && (
                              <p className="text-sm text-muted-foreground mb-2">
                                {task.description}
                              </p>
                            )}
                            <div className="flex flex-wrap gap-2">
                              <Badge variant={getPriorityColor(task.priority)}>
                                {task.priority === 'URGENT' ? '🔥' : ''} {task.priority}
                              </Badge>
                              <Badge variant="outline">{task.status.replace(/_/g, ' ')}</Badge>
                              {task.workArea && (
                                <Badge variant="secondary">{task.workArea.replace(/_/g, ' ')}</Badge>
                              )}
                            </div>
                          </div>
                        </div>

                        {task.dueDate && (
                          <div className={`flex items-center gap-2 text-sm mb-3 ${
                            isOverdue(task.dueDate) ? 'text-red-600 font-medium' : 'text-muted-foreground'
                          }`}>
                            <Calendar className="h-4 w-4" />
                            {isOverdue(task.dueDate) && '⚠️ Overdue - '}
                            Due: {new Date(task.dueDate).toLocaleString()}
                          </div>
                        )}

                        <div className="flex gap-2 pt-3 border-t">
                          {task.status === 'TODO' && (
                            <Button
                              size="sm"
                              onClick={() => updateTaskStatus(task.id, 'IN_PROGRESS')}
                            >
                              <Play className="h-4 w-4 mr-2" />
                              Start Task
                            </Button>
                          )}
                          {task.status === 'IN_PROGRESS' && (
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => {
                                setSelectedTask(task);
                                setShowCompletionDialog(true);
                              }}
                            >
                              <Check className="h-4 w-4 mr-2" />
                              Mark Complete
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Completed Tasks */}
            {completedTasks.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  Completed ({completedTasks.length})
                </h2>
                <div className="space-y-2">
                  {completedTasks.slice(0, 5).map(task => (
                    <div key={task.id} className="bg-gray-50 rounded-lg p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <CheckCircle className="h-4 w-4 text-green-600" />
                          <span className="text-sm line-through text-muted-foreground">
                            {task.title}
                          </span>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {getCategoryIcon(task.category)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tasks.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center">
                  <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4 opacity-50" />
                  <h3 className="text-lg font-semibold mb-2">All caught up!</h3>
                  <p className="text-muted-foreground">
                    No tasks assigned to you right now
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Task Completion Dialog with Attachments */}
        <Dialog open={showCompletionDialog} onOpenChange={setShowCompletionDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Complete Task</DialogTitle>
            </DialogHeader>
            {selectedTask && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-semibold mb-2">{selectedTask.title}</h3>
                  {selectedTask.description && (
                    <p className="text-sm text-muted-foreground">{selectedTask.description}</p>
                  )}
                </div>

                {/* Upload Completion Photos/Videos */}
                <div>
                  <h4 className="font-semibold mb-3">Add Completion Photos/Videos (Optional)</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Document your completed work with photos or videos
                  </p>
                  <TaskAttachments
                    taskId={selectedTask.id}
                    attachments={[]}
                    attachmentType="completion"
                    onUploadComplete={() => {
                      // Optionally refresh attachments
                    }}
                  />
                </div>

                <div className="flex gap-3 pt-4 border-t">
                  <Button
                    variant="outline"
                    onClick={() => setShowCompletionDialog(false)}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => {
                      updateTaskStatus(selectedTask.id, 'COMPLETED');
                      setShowCompletionDialog(false);
                    }}
                    className="flex-1"
                  >
                    <Check className="h-4 w-4 mr-2" />
                    Complete Task
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}

