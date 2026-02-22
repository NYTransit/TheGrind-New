export default function QuestionBreakdown() {
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-lg p-6">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-3xl font-bold text-gray-900">Question Database Breakdown</h1>
            <a
              href="/question_breakdown_tables.html" 
              target="_blank"
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
              data-testid="button-view-html"
            >
              View Full HTML Report
            </a>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-purple-50 p-6 rounded-lg border border-purple-200">
              <h3 className="text-lg font-semibold text-purple-800 mb-2">Daily Drop English</h3>
              <p className="text-3xl font-bold text-purple-600">2,743</p>
              <p className="text-sm text-purple-600">questions</p>
            </div>
            
            <div className="bg-blue-50 p-6 rounded-lg border border-blue-200">
              <h3 className="text-lg font-semibold text-blue-800 mb-2">Daily Drop Math</h3>
              <p className="text-3xl font-bold text-blue-600">11,153</p>
              <p className="text-sm text-blue-600">questions</p>
            </div>
            
            <div className="bg-green-50 p-6 rounded-lg border border-green-200">
              <h3 className="text-lg font-semibold text-green-800 mb-2">Baseline English</h3>
              <p className="text-3xl font-bold text-green-600">1,257</p>
              <p className="text-sm text-green-600">questions</p>
            </div>
            
            <div className="bg-orange-50 p-6 rounded-lg border border-orange-200">
              <h3 className="text-lg font-semibold text-orange-800 mb-2">Baseline Math</h3>
              <p className="text-3xl font-bold text-orange-600">798</p>
              <p className="text-sm text-orange-600">questions</p>
            </div>
          </div>

          <div className="bg-gray-50 p-6 rounded-lg">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Database Overview</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-gray-900">16,101</p>
                <p className="text-sm text-gray-600">Total Questions</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-gray-900">86.3%</p>
                <p className="text-sm text-gray-600">Daily Drop Coverage</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-gray-900">74.2%</p>
                <p className="text-sm text-gray-600">Math Questions</p>
              </div>
            </div>
          </div>
          
          <div className="mt-6 text-center">
            <p className="text-gray-600">
              Detailed breakdown tables with domain-by-score distributions are available in the full HTML report above.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}