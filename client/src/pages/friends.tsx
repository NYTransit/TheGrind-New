import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Users, UserPlus, Check, X, Flame } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export default function Friends() {
  const [friendUsername, setFriendUsername] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: friendsData } = useQuery({
    queryKey: ["/api/friends"],
  });

  const addFriendMutation = useMutation({
    mutationFn: async (username: string) => {
      await apiRequest("POST", "/api/friends/add", { username });
    },
    onSuccess: () => {
      toast({
        title: "Friend added",
        description: "Your friend has been added successfully.",
      });
      setFriendUsername("");
      queryClient.invalidateQueries({ queryKey: ["/api/friends"] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add friend",
        variant: "destructive",
      });
    },
  });

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendUsername.trim()) return;
    addFriendMutation.mutate(friendUsername.trim());
  };

  const friends = friendsData?.friends || [];
  // No friend requests in simplified system

  const getInitials = (name: string) => {
    return name.charAt(0).toUpperCase();
  };

  const getGradientClass = (index: number) => {
    const gradients = [
      "from-blue-400 to-purple-400",
      "from-green-400 to-blue-400", 
      "from-purple-400 to-pink-400",
      "from-yellow-400 to-red-400",
      "from-pink-400 to-red-400",
    ];
    return gradients[index % gradients.length];
  };

  return (
    <div className="p-4 space-y-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Friends</h2>
        <p className="text-gray-600 dark:text-gray-400">
          Add friends by username. Compare progress with people you know.
        </p>
      </div>

      {/* Add Friend */}
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Add Friend</h3>
          <form onSubmit={handleAddFriend} className="flex space-x-3">
            <Input
              type="text"
              placeholder="Enter username"
              value={friendUsername}
              onChange={(e) => setFriendUsername(e.target.value)}
              className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent dark:bg-gray-700 dark:text-white"
              data-testid="input-friend-username"
            />
            <Button
              type="submit"
              disabled={addFriendMutation.isPending || !friendUsername.trim()}
              className="bg-primary hover:bg-primary/90 text-white font-semibold py-3 px-6 rounded-xl"
              data-testid="button-add-friend"
            >
              {addFriendMutation.isPending ? "Adding..." : "Add"}
            </Button>
          </form>
        </CardContent>
      </Card>



      {/* Friends List */}
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Your Friends {friends.length > 0 && `(${friends.length})`}
          </h3>
          
          {friends.length === 0 ? (
            <div className="text-center py-8">
              <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 dark:text-gray-400 mb-2">No friends yet</p>
              <p className="text-sm text-gray-500 dark:text-gray-500">
                Add friends to compare progress and stay motivated!
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {friends.map((friend: any, index: number) => (
                <div
                  key={friend.id}
                  className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-xl"
                  data-testid={`friend-${friend.username}`}
                >
                  <div className="flex items-center space-x-3">
                    <Avatar className="w-12 h-12">
                      <AvatarFallback className={`bg-gradient-to-r ${getGradientClass(index)} text-white font-semibold`}>
                        {getInitials(friend.username)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">
                        {friend.username}
                      </p>
                      <div className="flex items-center space-x-4 text-sm text-gray-600 dark:text-gray-400">
                        <span>Level {7 + (index % 3)} English</span>
                        <span>Level {6 + (index % 4)} Math</span>
                        <span className="flex items-center space-x-1">
                          <Flame className="text-accent" size={12} />
                          <span>{5 + (index * 3)} day streak</span>
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-primary font-medium hover:underline"
                    data-testid={`button-view-profile-${friend.username}`}
                  >
                    View Profile
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 gap-4">
        <Card>
          <CardContent className="p-6 text-center">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center mx-auto mb-3">
              <Users className="text-primary" size={24} />
            </div>
            <h3 className="font-semibold text-gray-900 dark:text-white mb-1">Friends</h3>
            <p className="text-2xl font-bold text-primary" data-testid="text-friend-count">
              {friends.length}
            </p>
            <p className="text-xs text-gray-600 dark:text-gray-400">total friends</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
