function check_lucas(lucasApp)
%CHECK_LUCAS LUCAS（MATLAB アプリ）の gprFitPredict で例のデータを計算し、data/lucas_<場面>_<扱い方>.csv に書く。
%   lucasApp は LUCAS の matlab_app フォルダ。tools/compare_lucas.py で Python 版（factor_gp.py）と比べる。
%   実行例: matlab -batch "addpath('tools'); check_lucas('/path/to/LUCAS/matlab_app')"
addpath(lucasApp);
here = fileparts(fileparts(mfilename('fullpath')));
grid = linspace(-1, 1, 81)';
cells = [1 1; 1 2; 1 3; 2 1; 2 2; 2 3];
testX = repmat(grid, size(cells, 1), 1);
testScan = repelem(cells(:, 1), numel(grid));
testMark = repelem(cells(:, 2), numel(grid));
modes = ["none", "basis", "basis_int", "additive", "additive_int"];
for scenario = ["A", "B", "C"]
    data = readmatrix(fullfile(here, "data", "example_" + scenario + ".csv"));
    factors = struct("scanTrain", data(:, 2), "scanTest", testScan, "markTrain", data(:, 3), "markTest", testMark);
    for mode = modes
        result = alignest.models.gprFitPredict(data(:, 1), testX, 1, data(:, 4), "matern52", mode, factors);
        writematrix(result.prediction, fullfile(here, "data", "lucas_" + scenario + "_" + mode + ".csv"));
        fprintf('%s %-13s logParams = %s\n', scenario, mode, mat2str(result.logParams(:)', 6));
    end
end
end
