'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  CheckCircle, Circle, Clock, AlertTriangle, XCircle, 
  MessageSquare, Calendar, User, Tag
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
  assignee: {
    id: string;
    name: string;
    image: string | null;
  };
  assigner: {
    name: string;
  };
  comments: any[];
}

interface TaskBoardProps {
  tasks: Task[];
  onTaskClick: (task: Task) => void;
  onStatusChange: (taskId: string, newStatus: string) => void;
}

/**
 * Apple-Style Task Board Component
 * 
 * Kanban-style board with drag & drop (visual only for now)
 * Features: Priority colors, status columns, quick actions
 */

export function TaskBoard({ tasks, onTaskClick, onStatusChange }: TaskBoardProps) {
  const statuses = [
    { value: 'TODO', label: 'To Do', icon: Circle, color: 'text-gray-500' },
    { value: 'IN_PROGRESS', label: 'In Progress', icon: Clock, color: 'text-blue-500' },
    { value: 'REVIEW', label: 'Review', icon: AlertTriangle, color: 'text-purple-500' },
    { value: 'COMPLETED', label: 'Completed', icon: CheckCircle, color: 'text-green-500' },
  ];

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'URGENT': return 'border-l-4 border-l-red-500 bg-red-50';
      case 'HIGH': return 'border-l-4 border-l-orange-500 bg-orange-50';
      case 'MEDIUM': return 'border-l-4 border-l-blue-500 bg-blue-50';
      case 'LOW': return 'border-l-4 border-l-gray-500 bg-gray-50';
      default: return 'border-l-4 border-l-gray-500';
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'URGENT': return <Badge variant="destructive" className="text-xs">🔥 Urgent</Badge>;
      case 'HIGH': return <Badge className="text-xs bg-orange-500">High</Badge>;
      case 'MEDIUM': return <Badge variant="secondary" className="text-xs">Medium</Badge>;
      case 'LOW': return <Badge variant="outline" className="text-xs">Low</Badge>;
      default: return null;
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

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      {statuses.map(status => {
        const statusTasks = tasks.filter(t => t.status === status.value);
        const StatusIcon = status.icon;

        return (
          <div key={status.value} className="flex flex-col">
            {/* Column Header */}
            <div className="bg-white rounded-t-xl border border-b-0 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <StatusIcon className={`h-5 w-5 ${status.color}`} />
                  <h3 className="font-semibold text-gray-900">{status.label}</h3>
                </div>
                <Badge variant="secondary">{statusTasks.length}</Badge>
              </div>
            </div>

            {/* Tasks Container */}
            <div className="bg-gray-50 rounded-b-xl border border-t-0 p-3 min-h-[500px] space-y-3">
              {statusTasks.map(task => (
                <Card
                  key={task.id}
                  className={`
                    cursor-pointer transition-all duration-200 hover:shadow-lg
                    ${getPriorityColor(task.priority)}
                    ${isOverdue(task.dueDate) ? 'ring-2 ring-red-400' : ''}
                  `}
                  onClick={() => onTaskClick(task)}
                >
                  <CardContent className="p-4">
                    {/* Priority & Category */}
                    <div className="flex items-center justify-between mb-2">
                      {getPriorityBadge(task.priority)}
                      <span className="text-lg">{getCategoryIcon(task.category)}</span>
                    </div>

                    {/* Title */}
                    <h4 className="font-semibold text-sm mb-2 line-clamp-2">
                      {task.title}
                    </h4>

                    {/* Description */}
                    {task.description && (
                      <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                        {task.description}
                      </p>
                    )}

                    {/* Meta Info */}
                    <div className="space-y-2">
                      {/* Due Date */}
                      {task.dueDate && (
                        <div className="flex items-center gap-2 text-xs">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          <span className={isOverdue(task.dueDate) ? 'text-red-600 font-medium' : 'text-muted-foreground'}>
                            {isOverdue(task.dueDate) && '⚠️ '}
                            {new Date(task.dueDate).toLocaleDateString()}
                          </span>
                        </div>
                      )}

                      {/* Assignee */}
                      <div className="flex items-center gap-2 text-xs">
                        <User className="h-3 w-3 text-muted-foreground" />
                        <span className="text-muted-foreground truncate">
                          {task.assignee.name}
                        </span>
                      </div>

                      {/* Work Area */}
                      {task.workArea && (
                        <div className="flex items-center gap-2 text-xs">
                          <Tag className="h-3 w-3 text-muted-foreground" />
                          <span className="text-muted-foreground">
                            {task.workArea.replace(/_/g, ' ')}
                          </span>
                        </div>
                      )}

                      {/* Comments */}
                      {task.comments.length > 0 && (
                        <div className="flex items-center gap-2 text-xs">
                          <MessageSquare className="h-3 w-3 text-muted-foreground" />
                          <span className="text-muted-foreground">
                            {task.comments.length} comment{task.comments.length !== 1 ? 's' : ''}
                          </span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}

              {statusTasks.length === 0 && (
                <div className="text-center text-muted-foreground py-12">
                  <div className="text-4xl mb-2">✨</div>
                  <p className="text-sm">No tasks</p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

