import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Trophy, TrendingUp, Calendar, Medal } from "lucide-react";

const RANKING_SCOPES = [
  { id: "friends", label: "Friends" },
  { id: "school", label: "School" },
  { id: "region", label: "Region" },
  { id: "global", label: "Global" },
];

export default function Ranking() {
  const [selectedScope, setSelectedScope] = useState("friends");

  const { data: rankings } = useQuery({
    queryKey: ["/api/rankings", selectedScope],
    queryFn: () => fetch(`/api/rankings/${selectedScope}`).then(res => res.json()),
  });

  const getInitials = (username: string) => {
    return username.charAt(0).toUpperCase();
  };

  const getGradientClass = (index: number) => {
    const gradients = [
      "from-purple-400 to-pink-400",
      "from-blue-400 to-purple-400",
      "from-green-400 to-blue-400",
      "from-pink-400 to-red-400",
      "from-yellow-400 to-orange-400",
    ];
    return gradients[index % gradients.length];
  };

  const getRankBadgeColor = (rank: number) => {
    if (rank === 1) return "bg-accent text-white";
    if (rank === 2) return "bg-secondary text-white";
    if (rank === 3) return "bg-primary text-white";
    return "bg-gray-400 text-white";
  };

  // Use API data or fallback to empty array
  const leaderboard = rankings || [];
  const currentUserRank = leaderboard.find((entry: any) => entry.isCurrentUser);

  return (
    <div className="p-4 space-y-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">How I Rank</h2>
        <p className="text-gray-600 dark:text-gray-400">
          See how your pace compares to friends, school, region, and everyone on The Grind
        </p>
      </div>

      {/* Ranking Scope Tabs */}
      <div className="flex space-x-1 bg-gray-100 dark:bg-gray-700 rounded-xl p-1">
        {RANKING_SCOPES.map((scope) => (
          <Button
            key={scope.id}
            variant="ghost"
            size="sm"
            onClick={() => setSelectedScope(scope.id)}
            className={`flex-1 font-medium py-2 px-4 rounded-lg text-sm transition-colors ${
              selectedScope === scope.id
                ? "bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            }`}
            data-testid={`button-scope-${scope.id}`}
          >
            {scope.label}
          </Button>
        ))}
      </div>

      {/* Your Rank Card */}
      {currentUserRank && (
        <div className="bg-gradient-to-r from-accent to-orange-400 rounded-2xl p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-bold mb-2">Your Rank</h3>
              <p className="opacity-90">Among {selectedScope}</p>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold" data-testid="text-user-rank">
                #{currentUserRank.rank}
              </div>
              <div className="text-sm opacity-75">of {leaderboard.length}</div>
            </div>
          </div>
        </div>
      )}

      {/* Ranking Metrics */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-6 text-center">
            <div className="w-12 h-12 bg-secondary/10 rounded-xl flex items-center justify-center mx-auto mb-3">
              <TrendingUp className="text-secondary" size={24} />
            </div>
            <h3 className="font-semibold text-gray-900 dark:text-white mb-1">Progress Velocity</h3>
            <p className="text-2xl font-bold text-secondary" data-testid="text-velocity-rank">87%</p>
            <p className="text-xs text-gray-600 dark:text-gray-400">vs {selectedScope} avg</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6 text-center">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center mx-auto mb-3">
              <Calendar className="text-primary" size={24} />
            </div>
            <h3 className="font-semibold text-gray-900 dark:text-white mb-1">Consistency</h3>
            <p className="text-2xl font-bold text-primary" data-testid="text-consistency-rank">92%</p>
            <p className="text-xs text-gray-600 dark:text-gray-400">completion rate</p>
          </CardContent>
        </Card>
      </div>

      {/* Leaderboard */}
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {selectedScope.charAt(0).toUpperCase() + selectedScope.slice(1)} Leaderboard
          </h3>
          
          <div className="space-y-3">
            {leaderboard.map((entry: any, index: number) => (
              <div
                key={entry.username}
                className={`flex items-center justify-between p-3 rounded-xl ${
                  entry.isCurrentUser
                    ? "bg-primary/10 border border-primary/30"
                    : entry.rank === 1
                    ? "bg-gradient-to-r from-accent/10 to-orange-100 dark:from-accent/20 dark:to-orange-900/20 border border-accent/30"
                    : "bg-gray-50 dark:bg-gray-700"
                }`}
                data-testid={`leaderboard-entry-${entry.rank}`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${getRankBadgeColor(entry.rank)}`}>
                    {entry.rank === 1 ? <Trophy size={16} /> : 
                     entry.rank === 2 ? <Medal size={16} /> :
                     <span className="font-bold text-sm">{entry.rank}</span>}
                  </div>
                  <Avatar className="w-10 h-10">
                    <AvatarFallback className={`bg-gradient-to-r ${getGradientClass(index)} text-white font-semibold`}>
                      {entry.isCurrentUser ? "Y" : getInitials(entry.username)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className={`font-medium ${entry.isCurrentUser ? "text-primary" : "text-gray-900 dark:text-white"}`}>
                      {entry.username}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {entry.streak} day streak
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-sm font-semibold ${
                    entry.rank === 1 ? "text-accent" : 
                    entry.rank === 2 ? "text-secondary" :
                    entry.isCurrentUser ? "text-primary" : "text-gray-600 dark:text-gray-400"
                  }`}>
                    {entry.xp.toLocaleString()} XP
                  </div>
                  <div className="text-xs text-gray-600 dark:text-gray-400">This week</div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Achievement Highlights */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-lg font-bold text-gray-900 dark:text-white" data-testid="text-best-rank">
              #2
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-400">Best rank this month</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-lg font-bold text-gray-900 dark:text-white" data-testid="text-rank-trend">
              ↑3
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-400">Positions gained</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
