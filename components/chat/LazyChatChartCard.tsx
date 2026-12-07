import React from 'react';
import { Activity } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip } from 'recharts';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6'];

export const LazyChatChartCard: React.FC<{ card: any }> = ({ card }) => {
  return (
    <div className="mt-4 rounded-[22px] p-4 w-full md:w-[380px] bg-[#000000]/95 border border-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.15)] overflow-hidden relative group">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 bg-emerald-500/20 rounded-xl text-emerald-400">
          <Activity className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-bold text-[15px] text-white">{card.title}</h3>
          <p className="text-[11px] text-white/50">تحليل بيانات</p>
        </div>
      </div>
      <div className="h-[200px] w-full text-xs" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          {card.chartType === 'line' ? (
            <LineChart data={card.data}>
              <XAxis dataKey="name" stroke="#666" tick={{ fill: '#888' }} />
              <YAxis stroke="#666" tick={{ fill: '#888' }} />
              <Tooltip contentStyle={{ backgroundColor: '#111', borderColor: '#333', borderRadius: '8px' }} itemStyle={{ color: '#10b981' }} />
              <Line type="monotone" dataKey="value" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} activeDot={{ r: 6 }} />
            </LineChart>
          ) : card.chartType === 'pie' ? (
            <PieChart>
              <Pie data={card.data} cx="50%" cy="50%" innerRadius={40} outerRadius={80} paddingAngle={5} dataKey="value">
                {(card.data || []).map((_entry: any, index: number) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: '#111', borderColor: '#333', borderRadius: '8px' }} />
            </PieChart>
          ) : (
            <BarChart data={card.data}>
              <XAxis dataKey="name" stroke="#666" tick={{ fill: '#888' }} />
              <YAxis stroke="#666" tick={{ fill: '#888' }} />
              <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} contentStyle={{ backgroundColor: '#111', borderColor: '#333', borderRadius: '8px' }} />
              <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      {card.description && (
        <div className="mt-4 p-3 bg-white/5 border border-white/10 rounded-xl">
          <p className="text-xs leading-relaxed text-white/80 font-medium">{card.description}</p>
        </div>
      )}
    </div>
  );
};

export default LazyChatChartCard;
