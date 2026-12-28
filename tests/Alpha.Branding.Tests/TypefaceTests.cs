using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Media;
using Alpha.Branding.Services;
using Xunit;

namespace Alpha.Branding.Tests;

public class TypefaceTests
{
    /// <summary>WPF falls back to Segoe UI without a word when it can't find a built-in font.</summary>
    [Fact]
    public void WindowsUseTheBuiltInPoppins()
    {
        RunInSta(() =>
        {
            var windows = new Window[]
            {
                new MainWindow(),
                new SessionConfirmationDialog("Test Title", "Test Message")
            };

            foreach (var window in windows)
            {
                foreach (var weight in new[] { FontWeights.Normal, FontWeights.Medium, FontWeights.SemiBold })
                {
                    var typeface = new Typeface(window.FontFamily, FontStyles.Normal, weight, FontStretches.Normal);
                    Assert.True(typeface.TryGetGlyphTypeface(out var glyphs), $"{window.GetType().Name} has no font at {weight}.");
                    Assert.Contains(glyphs.Win32FamilyNames.Values, name => name.StartsWith("Poppins", StringComparison.Ordinal));
                }
            }
        });
    }

    [Fact]
    public void FilenamePrefixBoxShowsTheWholeDefaultPrefix()
    {
        RunInSta(() =>
        {
            var window = new MainWindow
            {
                WindowStartupLocation = WindowStartupLocation.Manual,
                Left = -32000,
                Top = -32000,
                ShowInTaskbar = false,
                SuppressExitConfirmation = true
            };
            window.Show();
            try
            {
                window.UpdateLayout();
                var box = FindByAutomationId(window, "PrefixTextBox");
                Assert.NotNull(box);
                box.Text = FileNameGenerator.DefaultPrefix;
                window.UpdateLayout();

                Assert.True(
                    box.ExtentWidth <= box.ViewportWidth,
                    $"\"{box.Text}\" is {box.ExtentWidth:0.#} wide and the box shows {box.ViewportWidth:0.#}.");
            }
            finally
            {
                window.Close();
            }
        });
    }

    private static TextBox? FindByAutomationId(DependencyObject parent, string id)
    {
        for (var i = 0; i < VisualTreeHelper.GetChildrenCount(parent); i++)
        {
            var child = VisualTreeHelper.GetChild(parent, i);
            if (child is TextBox box && AutomationProperties.GetAutomationId(box) == id) return box;
            if (FindByAutomationId(child, id) is { } found) return found;
        }
        return null;
    }

    private static void RunInSta(Action action)
    {
        Exception? failure = null;
        var thread = new Thread(() =>
        {
            try
            {
                if (System.Windows.Application.Current == null) _ = new App();
                action();
            }
            catch (Exception ex)
            {
                failure = ex;
            }
        });
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        thread.Join();
        if (failure != null) throw new InvalidOperationException(failure.Message, failure);
    }
}
