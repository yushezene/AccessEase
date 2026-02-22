# # from datasets import load_dataset
# # import pandas as pd

# # asset = load_dataset("asset")

# # rows = []

# # for item in asset["validation"]:
# #     original_text = item["original"]
# #     for simplification in item["simplifications"]:
# #         rows.append({
# #             "original_text": original_text,
# #             "rewritten_text": simplification,
# #             "mode": "simplified_language"
# #         })

# # asset_df = pd.DataFrame(rows)
# # asset_df.to_csv("asset_dataset.csv", index=False)

# # print("Saved", len(asset_df), "rows")

# import pandas as pd

# # Load survey data
# my_data = pd.read_excel("mydata.xlsx")

# # Rename columns 
# my_data = my_data.rename(columns={
#     my_data.columns[0]: "original_text",
#     my_data.columns[1]: "rewritten_text",
#     "Mode": "mode"
# })

# my_data = my_data[['original_text', 'rewritten_text', 'mode']]

# # Load ASSET
# asset_data = pd.read_csv("asset_dataset.csv")

# # Expand ASSET into all 5 modes
# asset_readability = asset_data.copy()
# asset_readability["mode"] = "enhanced_readability"

# asset_cognitive = asset_data.copy()
# asset_cognitive["mode"] = "cognitive_load_reduction"

# asset_focus = asset_data.copy()
# asset_focus["mode"] = "distraction_reduced_focus"

# asset_visual = asset_data.copy()
# asset_visual["mode"] = "visual_comfort_clarity"

# # Combine everything
# combined = pd.concat([
#     my_data,
#     asset_data,
#     asset_readability,
#     asset_cognitive,
#     asset_focus,
#     asset_visual
# ])

# # Remove missing rows
# combined = combined.dropna(subset=["original_text", "rewritten_text"])

# # Balance dataset
# samples_per_mode = 5000

# balanced = []

# for mode, group in combined.groupby("mode"):
#     my_group = my_data[my_data["mode"] == mode]
#     remaining_needed = samples_per_mode - len(my_group)

#     asset_group = group[group.index.isin(asset_data.index)]
    
#     sampled_asset = asset_group.sample(
#         n=min(len(asset_group), remaining_needed),
#         random_state=42
#     )

#     final_group = pd.concat([my_group, sampled_asset])
#     balanced.append(final_group)

# combined = pd.concat(balanced).reset_index(drop=True)


# print("Final dataset size:", len(combined))
# print(combined["mode"].value_counts())

# # Save final training file
# combined.to_csv("final_training_data.csv", index=False)

# print("Saved final_training_data.csv")
